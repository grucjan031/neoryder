# API między modułami (kontrakty)

## Strefy trafienia wroga

Pole `zone` w hurtboksie określa głowę, klatkę piersiową, miednicę lub kończynę humanoida.

## Kolizja oprawy ze strzałami

`addBulletBlockers(world, decor, minThickness, pieces?, signs?, bodyOnly?)` tworzy statyczne
kształty z `decorShapes.json` (pudełka wypalone z siatek GLB) i transformacji instancji.
`bodyOnlyBlocks(blocks, decor)` wskazuje bloki, które zatrzymują ciała, ale nie pociski;
sceny przekazują ten zbiór do `blockCollider` i `addBulletBlockers`. Pole `bullets`
w bloku pokoju to ręczny wyjątek od tej reguły. Grupa `BulletBlocker` przyjmuje
zapytania obu drużyn pocisków. Promienie linii strzału AI używają grupy pocisku.
Instancja może nadpisać klasyfikację modelu polem `blocksBullets`.

## Dekoracyjni więźniowie — run14

`RoomDefinition.inmates?: InmateDefinition[]` (`world/inmateSchema.ts`) opisuje
wyłącznie oprawę cel. Pola: unikalne `id`, `cell` (1–36), `position` (stopy,
albo kotwica leżenia), `yaw`, `pose` (`sit | pace | glass | rest | exercise |
lean | dead`), `seed` (liczba całkowita), `outfit` (`slate | olive | sand`),
`paceRadiusM` (0–1 m), `speed` (0,1–2). Zamknięty kontrakt odrzuca obce pola,
niepoprawne liczby i powtórzone identyfikatory/numerację cel.

`render/InmateView` klonuje ten sam szkielet `npc_civilian.glb` i używa
`npc_anims.glb` przez `npcAssets`, tak jak mieszkańcy kryjówki. Pozy leżące
i oparte modyfikują kości po próbce animacji. Martwy więzień ma stały czas
animacji i asymetryczną pozę. `inmatePose(def, timeS, roomSeed)` jest czystą
funkcją kosmetyczną: lokalny hash seeda ustala fazę i wariant stroju, bez
`Rng` runu, ciał Rapier, obrażeń, eventów, zapisu ani interakcji. Granice cel
i kolizja przeszkleń pochodzą wyłącznie z `blocks`. Inicjalizacja/zwalnianie
w `RoomScene`, aktualizacja tylko w `render`. Debug `inmates time <s|live>`
pozwala powtórzyć ujęcie i porównać ruch po sekundzie.

## Dostępność R25

`mission_cue` przekazuje HUD sygnał rozpoczęcia odliczania lub wejścia posiłków. AudioSystem przekazuje nazwę dopasowanego SFX i opcjonalną pozycję do `onCue` przed odtworzeniem, również przy wyciszeniu. Input odczytuje tryby przełączania w chwili naciśnięcia. Obrót klawiaturą trafia do istniejącego `lookDelta` na krok symulacji.

HUD udostępnia napisom istniejącą listę źródeł zagrożenia w pokojach i na arenie. Opcjonalne `point` w `mission_cue`, `ally_downed` i `ally_revived` wskazuje pozycję zapalnika lub sojusznika. Gdy pozycja jest nieznana, HUD wyświetla sam tekst.

## Replay R24

`ReplayRecorder.capture(step, snapshot, dt)` zapisuje wejście od kroku 1. `ReplayPlayer.next()` odtwarza kolejny snapshot albo zwraca `null` na końcu. `player.dt` dotyczy właśnie odczytanego kroku. Po `scene.step` sterownik odpytuje `query('replayChecksum')`. Pierwsza różnica emituje `replay_diverged { step, expected, actual }`. `query('replay')` udostępnia stan odtwarzacza, czas, krok i pierwszy rozjazd.

`SaveStore.replays.list()` zwraca wpisy `{ name, json }` od najnowszego. `put(entry)` zastępuje wpis o tej samej nazwie i ogranicza historię do trzech prób w jednej transakcji. `GameContext.attemptStartedAt` i `replayWeek` ustalają dane kalendarzowe próby. Ekrany wyboru runu i areny rejestrują decyzje przez `replayChoice(ctx.replayChoices, nazwa, callback)`, żeby odtworzyć je przed odpowiednim krokiem. Format i sterowanie opisuje [system replay](systems/replay.md).

## Progresja R15

`SynergySystem` rozpoznaje wejście w przegrzanie na zboczu `heat_changed.overheated` właściciela. Rozkaz `ally_order` z wariantem `focus` dostarcza cel. System śledzi członków drużyny przez `ally_spawned`, `ally_evacuated` i `entity_despawned`.

`simulate(attack, enemy, options)` przyjmuje identyfikatory implantów w `implants`, definicje synergii w `synergies` i tagi gracza w `buildTags`. Opcja `arcGroupSize` mierzy jedno starcie Łukomiotu z kilkoma zwykłymi przeciwnikami. Licznik `count` nadal oznacza kolejnych przeciwników.

## Arsenał drugiej generacji

Opcjonalne `damage_dealt.weaponId` identyfikuje broń, z której pochodzi pocisk, odłamek lub wybuch. Naszywki zachowują źródło zabójstwa po zmianie aktywnej broni.

`weapon_arc` przekazuje `points` od początku promienia kamery do końca łuku, w kolejności trafień. W widoku FPP renderer umieszcza początek linii przy wylocie. Punkty są migawką strzału. Renderer odpowiada za czas błysku i kosmetyczne odchylenia. `WeaponDeps` dostarcza pozycję gracza, listę potencjalnych celów i zapytanie o ściany dla przeskoków.

## Finał na Koronie

Poziom może wybrać profil `exitRadioTiming`. Profil wskazuje `tuning.missions[profil].exitRadioMaxWaitS` w sekundach. Po ukończeniu celu końcowego scena czeka na opróżnienie radia do tego limitu. `chorusCore` określa zasięg panelu, granice ekranów i opadów oraz pozycję drugiego monitora. `encounters[].chorus.members` wskazuje zsynchronizowane archetypy. Zagłuszenie przerywa moce i anuluje bufor wejścia przy wejściu w fazę. Reset portu zapisuje utratę premii na kolejnym punkcie kontrolnym.

- `objectiveNpcs[].seated` określa postać, odcień marynarki oraz wysokość i przesunięcie siedziska. Widok odtwarza `Sitting_Idle_Loop`. Gracz podchodzi do celu obok biurka. Punkt NPC leży na siedzisku i nie rejestruje hurtboxa.
- Pole `electric_field.warnS` określa lokalny czas ostrzeżenia przed impulsem,
  ograniczony do długości przerwy. Domyślną wartością jest `tuning.hazards.warnS`.
  Opcjonalna `palette: "orbis"` ustawia czerwony kolor kratki, jej krawędzi i impulsu.
- Cel z `suppressPowers: true` odcina wejścia `power` (pierwszy slot) i `power2` na czas jego realizacji.
- Poziom z `chorusCore` podaje pozycję jądra, cele podłączenia, transferu,
  zniszczenia, strefę biura i położenie skrzynki serwisowej. Ukończenie transferu emituje `chorus:off`.

## Transmisja studia

- Opcjonalne `RoomDefinition.broadcast` zawiera bryłę `terminal: { position, size }`, identyfikatory tekstur `liveTexture` i `hackedTexture` z katalogu `decals` oraz `screens: [{ id, position, size: { w, h }, yaw }]`. Pozycja oznacza środek powierzchni ekranu, yaw w radianach.
- Celownik korzysta z testu promienia i zasięgu interakcji kryjówki oraz przesłon świata pokoju. Akcja `power2` przy podpowiedzi „Hakuj” przełącza wszystkie ekrany na resztę pobytu. Komenda `broadcast hack` korzysta z tego samego przełączenia. `query('broadcast')` zwraca `{ hacked, screens: [{ id, texture }] }` lub `null` poza stacją. Stan należy do instancji pokoju.

## Cywile w pokojach walki

- Identyfikator spawnu wybiera również wygląd. W run12 definicje `tvAnchor`, `tvCamera`, `tvDirector`, `tvTechnician` i `tvAssistant` wybierają części tego samego animowanego modelu przez `clothingVariants[].parts`. Obsługuje je wspólna symulacja cywilów.
- Opcjonalne `clothingVariants[].materialColors` przypisuje nazwom materiałów modelu kolory RGB w zapisie `#rrggbb`. Widok stosuje je przed standardową paletą stroju. Dodatki przypięte do kości podążają za animacją i ragdollem.

- `RoomDefinition.civilians?: { id: string; position: Vec3; yaw?: number; state?: 'dead' | 'cowering' }[]`
  wskazuje definicje `src/data/civilians/*.json`; pozycja to stopy, yaw w radianach
  (model patrzy w +Z). `hideSpots?: Vec3[]` podaje kryjówki; brak uruchamia
  wybór z geometrii bloków. Każda instancja ma osobny `EntityId`.
  `state` pominięte zachowuje dotychczasowe zachowanie. `dead` tworzy ciało
  z zerowym HP, bez hurtboxa i zdarzenia zabójstwa, od pierwszej klatki w zamrożonej
  pozie ragdolla podpartej na `position.y` (pozycja to środek rzutu ciała).
  `cowering` zaczyna w `crouching` z `Cower_Loop`; bliski gracz i hałas zerują
  czas spokoju, po `tuning.civilians.residentCalmS` cywil szuka kryjówki jak zwykle.
  Początkowa panika dotyczy tylko tego spawnu; zwykli cywile zachowują swoje reakcje.
- Definicja cywila ma opcjonalne `idleClip` (`Idle_Loop` | `Idle_Talking_Loop` | `Dance_Loop`, domyślnie `Idle_Loop`) — klip bezczynności; goście klubu: `clubDancer`, `clubPatron`.
- `CivilianPopulation` (`src/civilians/population.ts`) tworzy neutralne encje,
  `Stats`, `Health` i hurtboxy. `step(dt, playerFeet | null)` działa w stałym
  kroku; `snapshots()` zwraca serializowalne pozycje, yaw, HP, stan,
  kryjówkę, czas śmierci i kierunek upadku. `targets()` udostępnia żywych
  cywilów wyłącznie jawnym zapytaniom mocy gracza. `dispose()` zwalnia zasoby.
- `CivilianPopulation.bloodPools()` udostępnia widok puli plam w układzie świata.
  Pozycja wskazuje podłoże pod tułowiem. Wiek i czas wzrostu są w sekundach.
  Ujemny wiek oznacza plamę ukrytą, a ciała z mapy zaczynają z pełną plamą.
  `civilian status` podaje liczbę widocznych plam.
- Cywile nie należą do `EnemyManager`, list celów wrogów, dyrektora,
  aim assist ani warunku ukończenia pokoju. Hurtbox używa grupy Enemy
  wyłącznie dla zgodności z zapytaniami broni/ostrza; rejestr ma team neutral.
  Obrażenia przez `DamageSystem`; strażnik przyjmuje tylko źródło gracza
  (także jego odbite pociski/statusy). Śmierć nie emituje `enemy_killed`.
- `CivilianHost.positionOf?(id)` podaje stopy strzelającego wroga; populacja sama słucha
  `weapon_fired`, `projectile_spawned` i `explosion`. `Civilian.alarm(point, close)` zgłasza zagrożenie.
  `InmateView.alarm(point, rangeM, calmS)` uruchamia reakcję więźniów.
- `GameEvents.civilianPanicked: { id: EntityId }` — jednokrotnie po reakcji
  na widocznego gracza lub hałas; `civilianKilled: { id: EntityId; by: EntityId | null }`
  — jednokrotnie po śmiertelnym trafieniu. Brak nagród i kar.
- Przy śmierci `CivilianPopulation` przekazuje aktualną pozę, prędkość ruchu
  oraz `damage_dealt.dir/knockback/point` do fizyki cywili. Po kroku świata
  host wywołuje `captureRagdolls(dt)`. `Civilian.ragdoll` udostępnia poprzednie
  i bieżące transformacje segmentów w świecie oraz znacznik zamrożenia.
  `CivilianView` interpoluje je i steruje kośćmi. Poza pozostaje do zwolnienia pokoju.
  Przy pełnym budżecie świata `CivilianPopulation.reserveBody()` odzyskuje
  najstarsze bryły przed spawnem przeciwnika.
- `civilian kill [dx dy dz impuls]` trafia najbliższego żywego cywila.
  Kierunek jest w osiach świata, impuls w N·s. Bez argumentów komenda używa kierunku celowania.
- Scena `?scene=scientist-test`, zapytanie `query('civilians')`, komenda
  `civilian spawn scientist` (przed graczem) służą sprawdzeniu mechaniki.

## Tło leśne rezydencji — run7 F-01–F-04

- `WeatherProfile.lighting.panoramaKind?: 'city' | 'forest'` wybiera tło; brak oznacza `city`.
  Schemat motywu również uzupełnia `render.panoramaKind` domyślnym `city`.
  `CityDressing.setWeather()` ustawia `tuning.render.panoramaKind`, przy wyjściu przywraca stan.
  `SceneAtmosphere.sync()` zwalnia poprzednią panoramę przy zmianie rodzaju.
- `buildForestLayout(seed, { floorY, exclusion? })` (`src/render/forestLayout.ts`) to czysty TS:
  `exclusion` ma pola `minX/maxX/minZ/maxZ` w metrach świata. Zwraca drzewa trzech warstw,
  liściaste, podszyt, pagórki, mgłę, słupy, światła, lądowisko, maszt, drony, przeloty i oczy.
  Całe bryły wraz z marginesem z `tuning.forest` omijają obrys; strumień `Rng.fork('forest')`
  jest niezależny od symulacji. Limity i parametry oprawy znajdują się w `tuning.forest` (GUI).
- `forestTerrainHeight(point, hills, floorY)` w `forestLayout.ts` podaje wysokość gruntu w metrach.
  Panorama próbkuje tę funkcję przy budowie siatki terenu i rozmieszczaniu roślin.
- `ForestPanorama(seed, floorY, exclusion?: Box3)` ma `sync(dt, horizon?)` i `dispose()` jak
  miejska `Panorama`; nie tworzy fizyki ani świateł punktowych. Wyłącznie tło renderu.
- Modele `res_*` obsługuje loader miasta. Materiały bloków i GLB `mat_res_*`:
  `res_arch_concrete`, `res_dark_walnut`, `res_nero_marble`, `res_plush_carpet`.
  Do etapu C tekstury używają istniejących zamienników; docelowe identyfikatory są zachowane.

## Rekwizyty kryjówki

`HubLayout.props?`: `{ id: string, kind: 'jukebox' | 'noodles' | 'radio' | 'bag',
label: string, focus: { position: Vec3, size: Vec3 } }[]`. Id są unikalne,
wymiary focus dodatnie. `label` pochodzi z walidowanego `hub/props.pl.json`.
`selectHubTarget(..., focusPaddingM, props = [])` wybiera najbliższe trafienie
spośród stacji, NPC i rekwizytów; cel rekwizytu ma `{ kind: 'prop', id }`.

Rekwizyty `kind: 'look' | 'bed' | 'billiard' | 'boats' | 'guitar' | 'knives' | 'puppets' | 'ride' | 'arcade' | 'chronicle'` obsługuje scena, nie `HubProps.use`; nie emitują `hub_prop_used`.
Drobne sprawy mieszkańców (`src/world/hubFavors.ts`, opis w `docs/systems/hub.md`) emitują `hub_favor: { id: string; step: number;
phase: 'start' | 'step' | 'done' }` po zamknięciu kroku. Postęp: `MetaState.hubFavors?: Record<string, number>`, zapis przez
`MetaManager.setHubFavor(id, steps)`. Zdarzenie `hub_prop_used` szafy grającej niesie `track` (0–3; 3 po sprawie „Czwarta przegródka”).

Zabawki emitują `hub_toy: { kind: 'cue' | 'click' | 'cushion' | 'pocket' | 'boat' | 'guitar' | 'bell' |
'throw' | 'stick' | 'clang' | 'crank' | 'puppet' | 'puppetFall' | 'clap' | 'rideLever' | 'rideJoint' | 'rideBrake' | 'rideChime' | 'arcadeStart' | 'arcadeMove' | 'arcadeNut' | 'arcadeHelmet' | 'arcadeHit' | 'arcadeOver' | 'turnstile'; point: Vec3 }`. Rekordy zabawek: `MetaState.hubRecords?: Record<string, number>` przez
`MetaManager.setHubRecord(id, score)` (tylko w górę). `HubToys`
(`src/scenes/hubToys.ts`): `use(def, yaw): boolean`, `step(dt): HubEventKind | null`, `update(alpha, dt, eye, aimYaw, facing)`.
Nocna drezyna emituje `hub_night_train: { kind: 'joint' | 'stop'; point: Vec3 }`. Poranna łódź: `hub_ferry: { kind: 'pole' | 'dock' | 'winch' | 'crate'; point: Vec3 }`. Wieczorny koncert: `hub_concert: { phase: 'start' | 'near' | 'far' | 'end'; point: Vec3 }`; `MusicDirector` milknie między `start`/`near` a `far`/`end`. Zapytanie debug `hubEvent` oddaje trwające wydarzenie pory (`concert`, `nightTrain`, `ferry` albo `null`). Rodzaje komentowanych zdarzeń: `HUB_EVENT_KINDS`
(`src/world/hubPowerDip.ts`), teksty `events.pl.json`. Pory: `applyHubShift(layout, shift)`, `hubShiftFor(meta, naps)`
(`src/world/hubShift.ts`). Pomieszczenia: `layout.rooms`, `visibleHubRooms` (`src/world/hubRooms.ts`).

`HubProps` jest stanem symulacji bez DOM/Three.js: `step(dt)`,
`use(id, yaw, interruptRadio = false): boolean`, `snapshot` oraz `bags` (kąt X/Z, poprzedni kąt,
prędkość). Przy zaakceptowanym użyciu emituje
`hub_prop_used: { prop: string; kind: 'jukebox' | 'noodles' | 'radio' | 'bag' }`.
Musztra w Kamiennej Dolnej emituje `hub_drill: { kind: 'jab' | 'cross'; point: Vec3 }` w chwili ciosu szeregu, gdy gracz jest bliżej niż
`tuning.hub.crowdStrikeHearM`. Kawałki `expansion.json` przyjmują `when.strength` (od tylu ludzi) i `when.strengthBelow` (poniżej tylu),
a `rooms[].openings` to otwory, przez które widać pomieszczenie z sąsiedniego (`{ x0, x1, z0, z1, y0, y1 }`).
Cooldown jest osobny dla każdego id; radio może zostać przerwane również w
czasie cooldownu. `HubChatter.activeId` identyfikuje rozmowę także w przerwach
między kwestiami. `interrupt(true)` nakłada cooldown przerwanej rozmowy;
domyślne `interrupt()` zachowuje możliwość natychmiastowego powrotu.
Utwór szafy gra `MusicDirector` ze zdarzenia `hub_prop_used`; scena pokazuje
kwestię `say`; makaron do Heli i kosmetycznej nakładki; radio przełącza
`force('lena_radio_broadcast')` / `interrupt()`. Audio filtruje regułę
`hub_prop_used` przez `when.kind` (np. `bag` → `bagHit`).

`AmbienceSource.atS?: number` to miejsce w nagraniu granym raz (`loops.json`, `once: true`);
`AudioSystem.updateAmbienceSource(index, position, gain, atS?)` je odświeża. `query('hubProps')` zwraca
`[{ id, kind, cooldownLeft, track?, angle? }]`; `hub use <id>` używa tego samego
cooldownu i efektów co E, bez wymogu bliskości. Atak działa tylko na worek
wybrany promieniem w zasięgu. Ruch worka nie ma collidera.

`neonTexts[].flicker` używa `FlickerDef`, identycznie jak napisy stacji.

`DecalDef.textureFolder?: 'screens' | 'labels'` pozwala umieścić na ścianie
lub podłodze ten sam nadruk co na modelu. Bez tego pola renderer czyta `decals/`.
`DecalDef.grounded?: boolean` oznacza naklejkę leżącą w całości na nieprzezroczystej
powierzchni; renderer scala takie naklejki w jedną siatkę na teksturę (bez podziału na
płaszczyzny). Nachodzące na siebie naklejki o różnych teksturach dostają kolejne warstwy
`renderOrder`, więc kolejność z układu zostaje. Nie ustawiać na szkle, siatce ani w powietrzu.
Opcjonalne `textureBand: [top, bottom]` wybiera poziomy wycinek obrazu.
Obie granice liczy się od góry w przedziale 0–1, a `bottom` musi być większe od `top`.

## Migotanie oprawy

`FlickerDef` (`src/world/dressingSchema.ts`): `{ pattern: 'buzz' | 'fail' |
'pulse' | 'fire', strength?: number (0..1), periodS?: number (>0) }`. Opcjonalne
`lights[].flicker`, `signs[].flicker` i `stations[].sign.flicker` korzystają z tego
formatu. Napisy zachowują także starszy format liczbowy 0..1.
`flickerIntensity(pattern, t, seed, strength?, periodS?)` w
`src/render/city/flicker.ts` zwraca mnożnik 0..1 bez Three.js, DOM, stanu i alokacji.
Czas w sekundach pochodzi z renderu; seed źródła z osobnego `Rng` sceny.
`flicker.pattern: "fire"` daje łagodne, nieregularne przygasanie. `periodS` skaluje
tempo zmian, a `strength` głębokość. Wzór pozostaje aktywny przy wyłączonych błyskach.
`CityLights(defs, floorY?, seed?)` przyjmuje kosmetyczne ziarno sceny; `floorY` może być
liczbą albo tablicą wysokości plam (indeks jak `defs`). `CityDressing` liczy ją przez
`lightSpotFloors(defs, floorY, layout.blocks)`: światło niżej niż `floorY` (np. w wykopie)
kładzie plamę na najwyższej nieobróconej bryle pod sobą; pozostałe zostają na `floorY`.
`lights[].groundGlow: false` pomija addytywną plamę pod źródłem.
Źródło nadal konkuruje o pulę świateł punktowych.
`HubDecor(panels, stations, fires?, hubTuning?, neonTexts?, seed?)` przyjmuje je dla napisów.
Wyłączenie `Settings.flashes` daje stałą jasność dla `buzz` i `fail`.

## Reakcje mieszkańców na przybycie do kryjówki

`HubSceneOptions.greetings?: { last(): string | null; mark(key: string): void }`
wstrzykuje pamięć ostatniego powitania. Domyślny adapter UI
`createHubGreetings()` (`src/ui/hub/greetings.ts`) czyta i zapisuje localStorage
pod kluczem `neoryder.hub.greeted`, przechwytując błędy dostępu. Symulacja nie
korzysta z localStorage; przy jego braku powitanie nadal występuje raz na wizytę.

`hubArrivalContext(meta, greeted)` (`src/world/hubArrival.ts`) jest czystą funkcją:
zwraca `{ kind: 'firstVisit' | 'victory' | 'death', key: string }` albo `null`.
Zero runów oznacza `firstVisit` / `first-visit`; w przeciwnym razie kontekst
pochodzi z `lastRuns[0].outcome` / `runId`. Brak ostatniego runu lub klucz równy
`greeted` daje `null`.

`NpcText.reactions?` zawiera opcjonalne listy `firstVisit`, `victory`, `death`
(każda niepusta, z niepustymi tekstami). `HubArrival` przechowuje kontekst wizyty,
wybiera NPC z reakcją najbliższego pozycji startowej i losuje jego kwestię przez
`Rng` z seeda `${key}:${npcId}`. `greet()` zwraca jedną kwestię; `react(id)`
zwraca reakcję tylko przy pierwszej rozmowie z danym NPC, inną od powitania,
jeśli lista ma więcej niż jeden tekst. Zwykły licznik `NpcDialogue` pozostaje
niezależny. `HubChatter.say(line)` pokazuje pojedynczą wymuszoną kwestię bez
ograniczenia odległości, emituje `hub_chatter_line` i używa istniejących czasów
napisów; powitanie ma `conversation: 'arrival'`.

Scena po `tuning.hub.arrivalDelayS` (domyślnie 2,5 s) odtwarza powitanie i woła
`greetings.mark(key)`. Otwarta stacja lub rozmowa E odracza powitanie.
`hub arrive <firstVisit|victory|death>` resetuje stan reakcji i planuje ponownie
powitanie (klucz debug `debug:<kind>`). `query('hubArrival')` zwraca
`{ kind, key, greetedNpc: string | null, reacted: string[] } | null`.

## Otoczenie kryjówki i przejazd pociągu

`AudioSystem.setAmbience(sources | null)` przyjmuje źródła `{ kind, position: Vec3,
radiusM, gain? }` (fire, generator, drip, steam, screens, crowd, radio, concert,
cooking; w Kamiennej Dolnej także murmur, press, hammer z `stationSounds.ts`). `updateAmbience(paused = false)` aktualizuje panoramę i głośność względem
istniejącego listenera; pauza zatrzymuje grafy. `activeAmbience` zwraca aktywne
`{ kind, gain }`. `setTrainPass(progress | null, hubTuning)` steruje kosmetycznym
dudnieniem (postęp 0..1, kierunek świata zachód → wschód). Wszystkie grafy należą
do AudioSystem, korzystają ze wspólnego kontekstu i szyny ambience → master/SFX.
`setAmbience(null)` sprząta również graf pociągu; `dispose` zwalnia całość.

`hubAmbienceSources(layout, extra, audioTuning?)` jest czystą funkcją ekstrakcji;
ekrany w promieniu `ambienceScreenClusterM` są łączone w skupiska. `loadAmbience`
waliduje jawne źródła z `src/data/hub/ambience.json` schematem zod.

`HubTrain` (bez Three.js/DOM) przyjmuje Rng i tuning kryjówki. `step(dt)` odmierza
czas symulacji; `force()` rozpoczyna przejazd natychmiast i losuje kolejny odstęp.
Na początku emituje `hub_train_passed: { durationS: number }` przez EventBus;
w szczycie emituje istniejące `camera_shake` (ustawienie screenShake respektuje
FpsCamera). `progress` udostępnia postęp lub null. Moduł sceny `HubSoundscape`
łączy harmonogram, audio i pulę pyłu, rejestruje `hub train`, udostępnia query
`hubAmbience` i sprząta przy opuszczeniu sceny. Render interpoluje stan pyłu;
harmonogram i ruch cząstek działają wyłącznie w step.

`HideoutAmbience` (`src/render/city/hideoutAmbience.ts`) obsługuje wizualny przejazd
w portalu E układu `hideout`. Na początku kroku przejazdu emituje przez EventBus
`hideout_train_light_started: { point: Vec3; durationS: number }`, gdzie `point`
to pozycja reflektorów przy wylocie tunelu. Zdarzenie udostępnia punkt i czas do
podpięcia przestrzennego dźwięku. Dotychczasowy `hub_train_passed` nadal opisuje
przejazd za ścianą zarządzany przez `HubSoundscape`.

`dressingLayout(layout)` przekazuje `CityDressing` kopię definicji oświetlenia ze
wzmocnieniem jednej lampy w istniejącej puli `CityLights` i wzorami migotania
wybranych źródeł. Filtruje wizualne emitery pary i kropli przejęte przez moduł.
`HubSoundscape` otrzymuje pełny układ z kotwicami audio. `step(dt)` odmierza czas,
`render(alpha)` aktualizuje widok przed `CityDressing.render`, a `dispose()`
zwalnia zasoby i wyrejestrowuje komendę debug.

### Spadek napięcia w kryjówce

`HubPowerDip` (`src/world/hubPowerDip.ts`, bez Three.js/DOM) przyjmuje Rng, tuning
kryjówki i EventBus. `step(dt)` odmierza czas symulacji i zwraca true w kroku powrotu
prądu; `force()` zaczyna spadek natychmiast i losuje kolejny odstęp. Na początku emituje
`hub_power_dip: { durationS: number }`. `level(flashes)` zwraca poziom zasilania 0–1
(`powerLevel(ageS, tuning, flashes)` to czysta krzywa), `active`, `nextInS`.
`loadHubEvents(data, npcIds)` waliduje `src/data/hub/events.pl.json` (zod, `npc` musi istnieć
w `npcs.pl.json`); `pickDipComment(...)` wybiera najbliższego NPC z wpisem.

Mnożnik jasności: `setPowerLevel(level)` / `getPowerLevel()` w `src/render/powerLevel.ts`
(0–1, domyślnie 1). Mnożą go z migotaniem: `CityLights` (światła i plamy), `SignRenderer`,
`LampCones`, napisy `HubDecor`, wspólne materiały `neon_*`/`light_white` (przez
`syncMaterials`) i ekrany `mat_screen_*`. Audio: `AudioSystem.setPowerLevel(level)` ścisza
źródła `generator`, `screens`, `radio` proporcjonalnie. Scena ustawia oba w `render`
i zeruje do 1 w `dispose`.

## Napisy oprawy kryjówki

`HubLayout.neonTexts?` zawiera `{ text, position, size, yaw, color }[]` (kolory hex z palety Neon Noir)
oraz pola szyldu `style?`, `icon?`, `hangM?` (`src/world/hubSignSchema.ts`, opis w `docs/systems/hub.md`, sekcja „Szyldy”).
`HubDecor` przyjmuje tę tablicę jako piąty argument, po `hubTuning`; napisy są kosmetyczne,
bez colliderów i korzystają z tych samych szyldów (`HubSigns`) co stacje.

## Z16 — Wieżyczka, Dron-haker i zagłuszenie

`PowerDeps.statuses?: StatusQuery` udostępnia statusy właściciela mocy.
`PowerBase.use()` sprawdza `has(owner, 'jammed')` przed kosztem i odnowieniem;
odmowa emituje `power_denied.reason: 'jammed'`, nie zużywa energii ani odnowienia.
Sceny przekazują istniejący `StatusSystem` w `createPowerFromDefinition`.
Blokada dotyczy nowych aktywacji, nie kończy już działających efektów.

Opcjonalne pola wroga: `stationary`, `hack { hackCooldownS, hackTelegraphS,
durationS }`, `drone.antenna`. `turret` wymaga `stationary: true` albo `drive`,
`grabbable: false`, `knockbackResist: 1`, danych strzeleckich i `body`;
`hacker` wymaga `hack`, `drone` i danych strzeleckich.
Haker nakłada `jammed` przez `DamageInfo.statuses` po trafieniu wiązką
(raycast do hurtboxa gracza, osłony blokują). Obrażenia przerywają telegraf
i uruchamiają pełne odnowienie; śmierć i Chwyt również przerywają atak.
HUD reaguje na `status_applied`/`status_expired` gracza.

## Warsztat modułów broni

Sklep warsztatu: `moddedWeapon(weaponId, moduleIds)` (`src/progression/moddedWeapon.ts`) zwraca definicję
broni po łatkach modułów (podgląd statystyk, odrzut FPP); `MODULE_SLOTS` ma też slot `grip`.

Rozszerzenie S4c-A: `MODULE_SLOTS = ['muzzle', 'cell', 'optic']`, typ `ModuleSlot`.
Moduł wymaga `slot` i `visual: { shape, color }` (kształt zgodny ze slotem).
`modulePatches` sortuje moduły według `MODULE_SLOTS`. Limit wynosi 3, po jednym
module na slot; wczytywanie meta zachowuje pierwszy moduł każdego slotu.
Format zapisu i `SAVE_VERSION = 6` pozostają bez zmian.
`HeldItem.step` przyjmuje opcjonalne `ctx.aimInScale`; `PlayerController.setAim(aim,
sensitivityScale = 1)` skaluje czułość. `Weapon` czyta `definition.aimSpreadScale`.
Wszystkie trzy skale domyślnie wynoszą 1; `aimFovScale` nadal określa ułamek FOV.
`FppViewModelOptions.modulesOf?: (weaponId: string) => readonly string[]` przekazuje
montaż do `FppBlaster`. `createModuleVisual(shape, color): Object3D` tworzy bryłę,
`attachModuleVisuals(gunRoot, moduleIds): () => void` zwraca idempotentny demontaż
zwalniający własne geometrie i materiały, bez zwalniania wspólnego gradientu FPP.

`moduleSchema` / `loadModuleDefinitions(data[])` / `moduleDefinitions` w
`src/progression/moduleSchema.ts` walidują `src/data/modules/*.json`:
`{ id, name, description, tags: string[], weaponKinds?: string[], patches }`.
`weaponKinds` ogranicza `WeaponDefinition.fireMode`; brak ograniczenia dopuszcza każdy tryb.
Łatki modułu mają `{ op, path, value }` bez `target`. `modulePatches(loadout)`
nadaje im `target: weapon:<id>` w kolejności broni i slotów, bez mutacji danych.
`RoomScene` przekazuje do `resolveLoadout` kolejno moduły i `options.patches`.

`append` wymaga tablicy `value` i dopisuje jej elementy do tablicy pod `path`;
nieobecne pole opcjonalne zaczyna od `[]`. Wynik musi przejść schemat i zachować
całą zapisaną tablicę (nieznane pola i ścieżki są błędem).

`LoadoutChoice.modules: Record<string, string[]>` mapuje id broni na uporządkowane id
modułów. `loadoutChoiceSchema` uzupełnia brakujące pole przez `{}` w zapisach v3,
bez zmiany wersji. Pełny `Loadout` ma opcjonalne `modules`; `MetaManager.loadout()`
zwraca ich głęboką kopię, a `RunManager.newRun` zamraża ją razem z ekwipunkiem.
`MetaManager.setLoadout` wymaga odblokowanych `module:<id>`, broni obecnej w zestawie,
zgodnego `weaponKinds`, braku duplikatów i limitu `progression.moduleSlotsPerWeapon`
(3, po jednym na slot). Ten sam moduł może być zamontowany w kilku broniach.
`unlockIdSchema` weryfikuje prefiks `module:` przeciw `moduleDefinitions`.

Bronie pociskowe mają opcjonalne `ricochets` (licznik odbić od świata).
`pierceCount` (liczba trafionych celów, domyślnie 1) i `pierceFalloff` (domyślnie 0)
są dostępne także poza trybem `pierce`. `fireProjectile` przenosi je do
`ProjectileSpec.pierce`, a `ricochets` do `ProjectileSpec.ricochets`.
Pocisk odbija kierunek i prędkość zgodnie z normalną ściany, zużywa jedno odbicie
i kontynuuje pozostały dystans kroku. Bez odbić kolizja świata kończy lot jak dotąd.
Odbicie nie zmienia właściciela, obrażeń ani pozostałego czasu życia.

Nadprzewodnik używa wariantu +20% `projectileSpeed`, −15% `heatPerShot`:
istniejące efekty synergii nie dają bonusu do obrażeń tego samego celu z `overload`.
Warsztat pokazuje grupę Moduły i selektory slotów przy wybranych broniach;
zmiana wywołuje `setLoadout` i zapis meta. Usunięcie broni usuwa jej przypisania.

## Nagroda po runie — wybór 1 z 3 kart

Kod: `src/progression/runRewardCards.ts`, dane `src/data/meta/runRewards.json` (zod), UI `src/ui/runRewardChoice.ts`.

- `RewardCard` (`src/core/metaTypes.ts`) to unia po `kind`: `weapon { weaponId }`, `module { moduleId, fits }`, `xp { amount }`, `data { amount }`; każda ma unikalne `id` w wyborze. Nowy rodzaj (np. `legendFragment`) = nowy wariant + schemat w `rewardCardSchema` + gałąź w `rollRunRewardCards`, `claimRewardCard` i `rewardCardView` (kompilator pilnuje kompletności).
- `rollRunRewardCards(state: { unlocks, outcome, rewardMult }, rng, config): RewardCard[]` — czysta, deterministyczna.
- `rewardStage(state, config): 1–4` i `rollRunRewardChoice(state, rng, config): { cards, stage, round?, rounds?, next? } | null` — cały wybór ze stopniem jakości; trudne zwycięstwo ma w `next` drugi zestaw (id kart z dopiskiem `#2`).
- `MetaState.pendingRewardChoice?: { runId, cards, stage?, round?, rounds?, next? } | null` (zapis v9, stopnie i drugi wybór od v15). `claimRunRewardCard` po pierwszej karcie przesuwa kolejny zestaw z `next` do `cards`. `applyRun` losuje karty (`Rng(seed).fork('rewardCards:<runId>')`) poza misjami fabularnymi; nieodebrany wybór nie jest nadpisywany.
- `MetaManager.claimRunRewardCard(runId, cardId): RewardCard | null` (idempotentne: brak wyboru tego runu = `null`), `debugRollRewardChoice()`.
- Zdarzenie `reward_card_claimed { runId, card }`. Komendy debug: `reward roll`, `reward claim <n>`, `reward legendary`, `legend give|reset`, `klaser`. Zdarzenia Klasera: `legend_completed { legendId, unlock }`, `head_beam { owner, from, to[] }`, `singularity_opened/closed` (zob. `docs/systems/klaser.md`).
- Bronie `source: "drop"` odrzuca `buyUnlock` („Ta broń wypada tylko z nagrody po runie.”).

## Chwyt i rzut (F2-09)

Uzupełnienia po przeglądzie F2-09:

- `Power.step(playerDt, input, worldDt = playerDt)` i
  `PowerSlots.step(playerDt, input, worldDt = playerDt)` są wstecznie zgodne.
  Chwyt krokuje loty po obsłudze wejścia (także nowy rzut) czasem świata;
  koszt trzymania, limit i odnowienie nadal używają czasu gracza.
- `GrabTarget.controlled?: boolean` wyklucza przejętego wroga z kandydatów.
  `GrabContact.normal: Vec3` jest normalną od przeszkody do lecącego ciała.
  `GrabPhysics.sweep(target, velocity, worldDt, accept?)` sprawdza także
  początkowe nakładanie, pomija odrzucone kontakty i przy tym samym czasie
  trafienia wybiera wroga przed światem. `accept` nie ma skutków ubocznych.
- `holdPosition(target, origin, desired, { owner, playerRadiusM, clearanceM })`
  wykonuje przelot od oka; zwraca `Vec3 | null` (brak bezpiecznego miejsca).
  Sprawdza odstęp od kapsuły właściciela; bez collidera używa kuli przy oku.
  `placeForRelease(target)` zatwierdza punkt kinematyczny przed rzutem,
  także dla chwytu i puszczenia zakolejkowanych w jednym hitstopie.
- Świat zadaje obrażenia przy normalnej prędkości uderzenia ≥ minImpactSpeed;
  kontakt z podłogą i lądowanie wymagają małej całkowitej prędkości ciała.
  Puszczenie ma pierwszeństwo przed wyczerpaniem energii i maxHoldS.
- Dron po przejęciu odzyskuje odstęp `skinM` od świata. `drone.massKg` w danych
  określa masę dla Chwytu i dynamicznego ciała, niezależnie od sensora.
  Przejęte AI ignoruje reakcje ruchu/stanu na damage_dealt, ale obrażenia
  i statusy nadal przechodzą zwykłą drogą. Zwolnienie zachowuje aktywne
  ogłuszenie ze StatusSystem; parowanie nie działa podczas controlled.
- `PowerBase.activationQueued` (chroniony getter) pozwala buforować puszczenie
  tylko dla istniejącego lub zakolejkowanego chwytu. Hitstop wyrównuje snapshoty
  wiązki, wrogów i skrzyń bez kroku fizyki; HUD zeruje stary licznik przy chwycie.

- `PowerInput` już zawiera `pressed`, `held`, `released`; F/E łapie po wciśnięciu,
  trzyma do puszczenia i rzuca po puszczeniu (również po hitstopie).
- `PowerDeps.grab?: GrabPhysics` jest opcjonalne; pozostałe moce go nie używają.
  `GrabPhysics(world, entities, enemies)` dostaje funkcję zwracającą `GrabTarget[]`.
  `registerObject(id, body, massKg)` rejestruje dynamiczny obiekt interaktywny
  i zwraca funkcję wyrejestrowania. `targets()` łączy obiekty i żywych wrogów.
  `contacts(target)` odczytuje rzeczywiste kontakty, `sweep(target, velocity, dt)`
  sprawdza przelot kształtu przez świat i hurtboxy wrogów (także sensory Drona).
  Kontakt ma `enemy: EntityId | null`, `point`, `normalY` (podparcie od dołu)
  i `impact: boolean` (świat lub wróg). Podparcie na obiekcie też kończy lot,
  ale samo uderzenie w obiekt nie zadaje obrażeń Chwytu.
- `GrabTarget`: `{ id, body: RigidBody, enemy: boolean, grabbable: boolean,
  massKg: number, setControlled?(controlled: boolean): void }`.
  Obiekty rejestruje scena, bez wyszukiwania po kolorze materiału.
- Opcjonalne `Enemy.grabTarget?(): GrabTarget` udostępnia ciało i przejęcie ruchu
  (zaimplementowane przez wszystkie wbudowane archetypy);
  `EnemyManager.grabTargets()` zwraca żywych wrogów. Brak `grabbable` oznacza
  `false`; dane pięciu lekkich archetypów mają `true`, Egzekutor ma `false`.
  Przejęcie natychmiast przerywa atak i oddaje token dyrektora (także kolejkę),
  ustawia snapshot `controlled?: boolean` i wstrzymuje AI. Snapshoty nadal
  odczytują ciało fizyczne. Zwolnienie przywraca `idle` lub nadal aktywne
  ogłuszenie żywemu wrogowi.
  Przejęcie obejmuje trzymanie i lot do lądowania; nie jest statusem bojowym.
  Scena po `world.step()` woła `EnemyManager.captureControlled()`, które przez
  opcjonalne `Enemy.syncControlled()` aktualizuje bieżącą pozycję przejętego
  wroga z ciała (poprzednia zostaje z początku kroku). Zapobiega to opóźnieniu
  modelu względem wiązki i zachowuje interpolację podczas dynamicznego lotu.
- `PowerBase` ma chronione `cooldownOnActivation` (domyślnie `true`) i
  `startCooldown()`. Chwyt ustawia `false` i zaczyna odnowienie po puszczeniu.
  `power_used` pozostaje zdarzeniem pobrania kosztu; nowe `power_released:
  { power: string; user: EntityId }` zaczyna odnowienie Chwytu w HUD.
- `power_denied.reason` rozszerza się o `'too_heavy' | 'out_of_range'`;
  odmowy wyboru celu nie pobierają energii ani nie zaczynają odnowienia.
- `GrabPower.heldTarget` to `EntityId | null`; `beam` to tylko odczytywany przez
  render stan `{ previous: { from, to }, current: { from, to } } | null`.
  Reset zwalnia trzymany cel i wszystkie loty oraz subskrypcje. Śmierć właściciela
  opuszcza cel bez obrażeń, śmierć/despawn celu odłącza jego przejęcie.
- Scena krokuje trzymanie czasem gracza, loty czasem świata przed fizyką.
  Rzut włącza dynamiczne ciało i CCD; pierwsze kwalifikujące zderzenie przy
  prędkości ≥ `minImpactSpeed` zadaje obrażenia raz na cel
  przez `DamageSystem.deal`, źródło gracza, tagi `#power`, `#grab`.
  Upuszczenie bez rzutu nie zadaje obrażeń. Przy lądowaniu żywy wróg wraca do AI.
  `grab.json` zawiera też `landingNormalY` i `landingSpeedMps` (próg podparcia
  i całkowitej prędkości kończących lot). Obiekt po pierwszym trafieniu wraca
  do zwykłej fizyki dynamicznej (bez dalszych obrażeń od tego rzutu).
  Render nie modyfikuje ciał ani mocy.

Zmiany w tym pliku zatwierdza Architekt. Kod w `src/core/` musi być z nim zgodny. Sygnatury podane w TypeScript.

## Pętla gry — `src/core/loop.ts`

```ts
export const SIM_DT = 1 / 60;          // s, stały krok symulacji
export const MAX_STEPS_PER_FRAME = 5;  // ochrona przed "spiralą śmierci"

export interface LoopCallbacks {
  /** Jeden krok symulacji. dt = SIM_DT * timeScale (0 przy hitstopie). */
  step(dt: number, tick: number): void;
  /** Rysowanie. alpha ∈ [0,1) — postęp między ostatnim a następnym krokiem. */
  render(alpha: number, frameDt: number): void;
}

export interface Clock { now(): number }            // ms; domyślnie performance.now
export interface FrameScheduler {                   // domyślnie requestAnimationFrame
  request(cb: (timeMs: number) => void): number;
  cancel(id: number): void;
}

export class GameLoop {
  constructor(cb: LoopCallbacks, opts?: { clock?: Clock; scheduler?: FrameScheduler });
  start(): void;
  stop(): void;
  /** Ręczne przesunięcie czasu (testy, headless). Zwraca liczbę wykonanych kroków. */
  advance(realMs: number): number;
  readonly tick: number;        // liczba wykonanych kroków symulacji
  paused: boolean;              // pauza: akumulator nie rośnie
  /** Mnożnik czasu symulacji (spowolnienie). 1 = normalnie. */
  timeScale: number;
  /** Zamrożenie symulacji na `ms` czasu rzeczywistego (hitstop). Kumuluje się jako max, nie suma. */
  hitstop(ms: number): void;
}
```

Zasady: krok zawsze ma długość `SIM_DT` w czasie rzeczywistym; `timeScale` i hitstop zmieniają tylko `dt` przekazywane do `step` (podczas hitstopu `step` jest nadal wołany z `dt = 0`, żeby wejście i UI działały, a fizyka jest pomijana, gdy `dt === 0`). Po przekroczeniu `MAX_STEPS_PER_FRAME` nadmiar akumulatora jest odrzucany.

## EventBus — `src/core/events.ts`

```ts
export type EntityId = number;

/** Mapa wszystkich zdarzeń gry. Nowe zdarzenia dopisuje się tutaj (po zatwierdzeniu w api.md). */
export interface GameEvents {
  run_started: { seed: string };
  scene_loaded: { sceneId: string };
  entity_spawned: { id: EntityId; kind: string };
  entity_despawned: { id: EntityId };
  damage_dealt: { source: EntityId | null; target: EntityId; amount: number; tags: readonly string[] };   // F1: rozszerzone o point/dir/killed — patrz „Kontrakty F1”
  enemy_killed: { id: EntityId; killer: EntityId | null; tags: readonly string[]; dir?: Vec3 }; // kierunek ciosu kończącego dla upadku
  parry_success: { defender: EntityId; projectile: EntityId | null; attacker: EntityId | null; perfect?: boolean }; // perfect = blok wciśnięty tuż przed trafieniem; defender = kto parował (odbiorcy filtrują po nim); projectile: null = sparowany cios wręcz
  power_used: { power: string; user: EntityId };
  hitstop: { ms: number };
}

export type EventType = keyof GameEvents;
export type Handler<K extends EventType> = (payload: GameEvents[K]) => void;

export class EventBus {
  on<K extends EventType>(type: K, h: Handler<K>): () => void;   // zwraca unsubscribe
  once<K extends EventType>(type: K, h: Handler<K>): () => void;
  off<K extends EventType>(type: K, h: Handler<K>): void;
  emit<K extends EventType>(type: K, payload: GameEvents[K]): void;
  clear(): void;
}
```

Zasady: emisja synchroniczna, handlery w kolejności rejestracji; wyjątek w handlerze jest logowany (`console.error`) i nie przerywa pozostałych; odpięcie handlera w trakcie emisji jest bezpieczne (emisja iteruje po kopii). Brak globalnego singletonu w kodzie testowalnym — instancja jest przekazywana przez `GameContext`.

## Statystyki — `src/core/stats.ts`

```ts
export const STAT_IDS = [
  'maxHealth', 'moveSpeed', 'damage', 'attackSpeed',
  'maxEnergy', 'energyRegen', 'heatCapacity', 'coolingRate',
  'maxStamina', 'staminaRegen', 'extraJumps', // bazy sceny: 100, 30/s, 0
  'damageTaken', // F1: mnożnik otrzymywanych obrażeń, baza zawsze 1 (blok = mult 0.3)
  'dashCooldown', // F1: odnowienie dashu (s), baza z tuning.player.dashCooldownS
] as const;
export type StatId = (typeof STAT_IDS)[number];

export type ModifierType = 'flat' | 'percent' | 'mult';

export interface StatModifier {
  stat: StatId;
  type: ModifierType;
  /** flat: wartość dodawana; percent: ułamek (0.3 = +30%), sumowany; mult: mnożnik (1.5), mnożony. */
  value: number;
  /** Identyfikator źródła, np. 'implant:overclock', 'tree:blade:3'. Służy do zdejmowania. */
  source: string;
}

/** wartość = (base + Σflat) × (1 + Σpercent) × Πmult, wynik nie mniejszy niż 0. */
export function computeStat(base: number, mods: readonly StatModifier[]): number;

export class Stats {
  constructor(base: Partial<Record<StatId, number>>);
  get(stat: StatId): number;               // cache, przeliczany po zmianie
  getBase(stat: StatId): number;           // brak bazy = 0
  setBase(stat: StatId, value: number): void;
  add(mod: StatModifier): void;
  removeBySource(source: string): number;  // zwraca liczbę zdjętych
  modifiers(stat?: StatId): readonly StatModifier[];
}
```

Nowe `StatId` dodaje tylko Architekt (lista jest też źródłem dla `z.enum` w schematach danych).

Wytrzymałość: `PlayerController` przyjmuje opcjonalny szósty argument z bazami
`Stats` (domyślnie `maxStamina: 100`, `staminaRegen: 30`, `extraJumps: 0`).
`stats` kontrolera zasila `stamina: PlayerStamina` (`current`, `max`, `spend(n)`,
`set(n)`, `step(dt)`). Kontroler wykonuje krok zasobu w czasie gracza i publikuje
`stamina_changed` po zmianie wartości lub maksimum oraz na pierwszym dodatnim
kroku (dla HUD scen debug utworzonego po kontrolerze); `set()` publikuje również
stan początkowy po utworzeniu HUD. `stamina_denied` sygnalizuje brak pełnego kosztu
dashu/skoku w powietrzu. `PlayerState.airJumpsUsed` zastępuje `doubleJumpUsed`;
limit to `floor(stats.get('extraJumps'))`. Zużycie sprintu następuje tylko przy
faktycznym przesunięciu poziomym poza dashem i slide. Po zejściu do zera sprint
wraca dopiero powyżej `tuning.player.sprintMinStamina`. Wytrzymałość nie należy
do `RunState` ani `exportState()` pokoju; każdy pokój zaczyna z pełną pulą.

## RNG — `src/core/rng.ts`

```ts
export function hashSeed(seed: string): number;   // 32-bit, deterministyczny (np. xmur3/cyrb53)

export class Rng {
  constructor(seed: string | number);
  next(): number;                          // [0, 1)
  float(min: number, max: number): number; // [min, max)
  int(min: number, max: number): number;   // [min, max] włącznie
  chance(p: number): boolean;
  pick<T>(items: readonly T[]): T;         // rzuca błąd przy pustej tablicy
  shuffle<T>(items: T[]): T[];             // w miejscu, Fisher–Yates, zwraca tę samą tablicę
  /** Niezależny strumień pochodny, deterministyczny dla (seed, label). Nie zmienia stanu rodzica. */
  fork(label: string): Rng;
  getState(): number;
  setState(state: number): void;
}
```

Algorytm: mulberry32 (lub sfc32) — wybór udokumentowany w `docs/adr/0002-rng.md`. Ten sam seed daje ten sam ciąg na każdej platformie.

## Tuning — `src/core/tuning.ts`

```ts
export const tuning = {
  time:   { hitstopLightMs: 40, hitstopHeavyMs: 80, lastKillSlowmoS: 0.3, lastKillTimeScale: 0.2 },
  camera: { fov: 90, shakeMax: 0.4 },
  physics:{ gravity: -20, maxDynamicBodies: 300 },
  sandbox:{ cubeSpawnHeight: 6 },
};
export type Tuning = typeof tuning;
/** Buduje panel lil-gui ze wszystkich liczbowych pól (rekurencyjnie, folder na grupę). */
export function createTuningGui(t?: Tuning): import('lil-gui').GUI;
```

Obiekt jest mutowalny: kod czyta wartość przy użyciu (`tuning.time.hitstopLightMs`), nie kopiuje jej przy starcie, żeby zmiany z panelu działały na żywo. `createTuningGui` importuje lil-gui dynamicznie lub jest wołane tylko w trybie debug.

## Zapis — `src/core/save.ts`

```ts
export const SAVE_VERSION = 5;

export interface MetaSave { saveVersion: number; createdAt: number; updatedAt: number; meta: MetaState }
export interface RunSave  { saveVersion: number; seed: string; startedAt: number; run: RunState }

export type Migration = (data: Record<string, unknown>) => Record<string, unknown>;
/** migrations[n] migruje z wersji n do n+1. */
export function migrate(data: Record<string, unknown>, migrations: readonly Migration[], target: number): Record<string, unknown>;

export interface SaveStore {
  loadMeta(): Promise<MetaSave | null>;
  saveMeta(data: MetaSave): Promise<void>;
  loadRun(): Promise<RunSave | null>;
  saveRun(data: RunSave): Promise<void>;
  clearRun(): Promise<void>;
}
export function createIndexedDbSaveStore(dbName?: string): SaveStore;   // domyślnie 'neoryder'
export function createMemorySaveStore(): SaveStore;                     // testy

export interface Settings {
  mouseSensitivity: number; fov: number; masterVolume: number;
  sfxVolume: number; musicVolume: number; invertY: boolean;
  screenShake: number; flashes: boolean; quality: 'low' | 'medium' | 'high';
  bindings: Partial<Record<Action, string>>;
}
export function loadSettings(storage?: Storage): Settings;              // localStorage, wartości domyślne przy braku/błędzie
export function saveSettings(s: Settings, storage?: Storage): void;
```

Ustawienia Z6: czułość 0,1–5 (domyślnie 1), FOV 60–110 (90), głośności
0–1 (master 1, SFX 1, muzyka 0,7), `invertY=false`, `screenShake=1` (0–1),
`flashes=true`, `quality='high'`, `bindings={}`. Każde błędne lub brakujące pole
otrzymuje własną wartość domyślną. Nieznane akcje i zarezerwowane kody są pomijane.
Bez argumentu `Storage` w przeglądarce `loadSettings()` zwraca wspólny, mutowalny
obiekt sesji. Ekrany zapisują go przy każdej zmianie; istniejące kontrolery
odczytują zmiany bez przeładowania. Wywołanie z `Storage` zawsze dekoduje osobny obiekt.
Nie dodano zdarzenia do `GameEvents`. `main.ts` ustawia bazowy FOV w `tuning.camera.fov`
przy starcie i po zmianie ustawień. `FpsCamera` mnoży amplitudę traumy przez
`screenShake`, a `PlayerController` odwraca znak pionowego ruchu dla `invertY`.
`AudioSystemOptions.locate?: (id: EntityId) => Vec3 | null` uzupełnia brakujący
punkt `enemy_telegraph`. Jawny `point` ma pierwszeństwo. Bez pozycji dźwięk gra centralnie.
Fakt `telegraphKind` ma wartość `style ?? kind`. Styl wybiera dźwięk i jego napis,
a symulacja i HUD nadal rozpoznają atak po `kind`.

`AudioSystemOptions.sfxVolume?: () => number` (domyślnie 1) mnoży głośność główną;
`AudioSystem.updateVolume()` aktualizuje gain także dla trwających dźwięków.
`quality` i `musicVolume` są obecnie wyłącznie zapisywane.

Meta i run mają osobne tablice migracji (`metaMigrations`, `runMigrations`); szczegóły v3 w sekcji „Kontrakty F4”.

Wczytany zapis z `saveVersion < SAVE_VERSION` jest migrowany; z `saveVersion > SAVE_VERSION` — odrzucany z ostrzeżeniem (nie nadpisujemy zapisu z nowszej wersji gry).

## Wejście — `src/core/input/`

```ts
export type Action = 'moveForward' | 'moveBack' | 'moveLeft' | 'moveRight'
  | 'jump' | 'sprint' | 'dash' | 'crouch' | 'attack' | 'block' | 'swap' | 'power'
  | 'power2' | 'weapon1' | 'weapon2' | 'weapon3' | 'bladeThrow' | 'coolWeapon'
  | 'aim' | 'map' | 'inventory' | 'squadCommand' | 'pause';
export type BindingOverrides = Partial<Record<Action, string>>;
export function resolveBindings(overrides?: BindingOverrides): Record<string, Action>;
export function assignBinding(overrides: BindingOverrides, action: Action, code: string): BindingOverrides;
export function isBindingCode(code: string): boolean;

export interface InputSnapshot {
  held: ReadonlySet<Action>;
  pressed: ReadonlySet<Action>;   // wciśnięte od poprzedniego kroku symulacji
  released: ReadonlySet<Action>;
  lookDelta: { x: number; y: number }; // piksele myszy od poprzedniego kroku
}

export class Input {
  constructor(target: HTMLElement, getBindings?: () => BindingOverrides, padOptions?: PadOptions);
  clear(): void; // zeruje przytrzymane akcje i ruch myszy przy pauzie/rebindzie
  /** Wołane raz na krok symulacji; zwraca stan i zeruje pressed/released/lookDelta. */
  snapshot(): InputSnapshot;
  requestPointerLock(): void;
  readonly pointerLocked: boolean;
  onFocusLost(cb: () => void): () => void;   // utrata fokusu / pointer lock -> pauza
  dispose(): void;
}
```

Mapowanie klawiszy w danych (domyślnie WASD, Space, Shift, Q = dash, Ctrl = crouch, LPM = attack, PPM = block, R/F = swap/power).

### Pad i urządzenie aktywne

- `input:deviceChanged` ma payload `{ device: 'keyboardMouse' | 'gamepad' | 'touch', layout: 'xbox' | 'playstation' | 'generic' }`. `Input.activeDevice` zwraca ten sam stan synchronicznie. `generic` korzysta z glifów Xbox.
- `GameLoop` wywołuje opcjonalny callback `beforeFrame(frameDt)` przed krokami, również na pauzie. `Input.update(frameDt, gameplayEnabled)` odczytuje standardowy pad raz na klatkę i udostępnia `Input.padFrame` nawigacji menu. Drugi argument może być predykatem sprawdzanym po wykryciu pada. `InputSnapshot.gamepad?` niesie ruch od −1 do 1 i prędkość obrotu w radianach na sekundę. Krawędzie akcji pada są konsumowane w `snapshot()` razem z wejściem klawiatury.
- `Input.padPauseButton` zwraca indeks przypisanego przycisku pauzy, jeśli został wciśnięty w bieżącej klatce. Aplikacja obsługuje go również na pauzie. `GamepadBindingOverrides` mapuje akcję na indeks standardowego przycisku albo `null` dla jawnego braku przypisania. `resolveGamepadBindings` zwraca akcje krótkie i długie dla poszczególnych przycisków. `Settings.gamepad` przechowuje nadpisania i parametry gracza.
- Sceny mogą wstrzyknąć `PlayerController.setAimTargets(() => readonly Vec3[])`. Zwracają punkty celowania żywych wrogów przez istniejące zapytania sceny do `EnemyManager.forEach`. Kontroler sprawdza linię widzenia w świecie Rapiera i stosuje pomoc tylko do migawki pada.
- `PadNavigation.update(frame, dt)` obsługuje fizyczne przyciski nawigacji niezależnie od przypisań w grze. `inputGlyphLabel` i `setInputHint` używają aktualnego urządzenia i ustawień do wyświetlania skrótów. `GameContext.input?` udostępnia migawkę diagnostyczną scenie `pad-test`.

### Dotyk (telefon i tablet)

- `getTouchMode()` (`touchDevice.ts`) zwraca `'off' | 'auto' | 'forced'`. `auto`: głównym wskaźnikiem jest palec (`pointer: coarse` i `maxTouchPoints > 0`). `?touch=1` wymusza dotyk na komputerze, `?touch=0` go wyłącza; wybór trwa do zamknięcia karty.
- `Input` z opcją `touch: { mode, settings }` startuje jako urządzenie `touch`, nie prosi o pointer lock i pomija zdarzenia myszy dosyłane po dotknięciu. Prawdziwa mysz, klawiatura lub pad przełączają urządzenie; dotknięcie ekranu wraca do `touch`.
- `Input.touchPress(action, source?)`, `touchRelease(source)`, `setTouchMove(x, y)` i `addTouchLook(dx, dy)` przyjmują stan z nakładki `TouchControls`. Ruch i obrót trafiają do `InputSnapshot.gamepad` w jednostkach pada, więc sceny nie rozróżniają dotyku i pada, a pomoc w celowaniu działa bez zmian.
- `prepareMobileScreen(onPortrait)` (`mobileScreen.ts`) ustawia `data-touch` na `<html>`, wyłącza powiększanie, a po pierwszym dotknięciu włącza pełny ekran i blokadę poziomą, jeśli przeglądarka je ma.
- Element HUD-u z `data-touch-action="<akcja>"` jest na telefonie przyciskiem tej akcji.
- `applyQuality` z `touch: true` liczy rozdzielczość z budżetu `tuning.touch.maxPixels`.

## Kontekst gry i sceny — `src/core/context.ts`, `src/scenes/`

```ts
export interface GameContext {
  bus: EventBus;
  rng: Rng;
  loop: GameLoop;
  tuning: Tuning;
  debug: boolean;
  commands?: CommandRegistry;                  // rejestr komend debug
  camera?: import('three').PerspectiveCamera;   // kamera główna (sceny FPP)
  audio?: AudioSystem;                          // dźwięki (#14), jeden na aplikację
}

export interface Scene {
  readonly id: string;
  /** Ładowanie zasobów, budowa świata fizyki i obiektów Three.js. */
  init(ctx: GameContext, three: import('three').Scene): Promise<void> | void;
  step(dt: number, input: InputSnapshot): void;
  /** frameDt: czas rzeczywisty klatki w s (efekty kamery działające także w hitstopie). */
  render(alpha: number, frameDt?: number): void;
  query?(name: string): unknown;   // dane do testów i window.__neoryder
  reset?(): void;                  // komenda debug 'reset'
  dispose(): void;
}

export type SceneFactory = () => Scene;
/** Pobiera chunk sceny (`import()`) i zwraca jej fabrykę; samo wywołanie nie buduje sceny. */
export type SceneLoader = () => Promise<SceneFactory>;
export const scenes: Record<string, SceneLoader>;   // src/scenes/index.ts
```

Rejestr jest asynchroniczny: `const scene = (await scenes[id]())()`. `src/scenes/index.ts` nie importuje statycznie żadnej
sceny, a `main.ts` pobiera scenę, `three` i `render/outline` dopiero dla `?scene=<id>`; scenę buduje po rendererze,
jakości i kamerze, przed `scene.init()`.

**Co wolno importować statycznie z kodu menu** (`main.ts`, `ui/mainMenu`, `ui/bootSplash`, `core/save`, `progression/meta`):
tylko moduły danych i schematów bez Rapiera, `three` i danych pokoi. Służą do tego lekkie odpowiedniki rejestrów:

| Lekki moduł (menu, zapis, meta)                                  | Pełny moduł (tylko sceny)                                       |
| ---------------------------------------------------------------- | --------------------------------------------------------------- |
| `combat/powers/definitions` — `powerDefinitions`, `loadPower*`   | `combat/powers/registry` — to samo (reeksport) + fabryki mocy   |
| `world/missionCatalog` — `missionCatalog` (sam schemat)          | `world/missions` — `missionDefinitions` (+ pokoje, wymagania)   |
| `world/runSchema` — `runStateSchema`, `sectorMapSchema` i inne   | `world/run` — to samo (reeksport) + `RunManager`                |

Pilnuje `tests/unit/sceneRegistry.test.ts` (domknięcie importów statycznych `main.ts`).

## Debug — `window.__neoryder`

W trybie debug `query('viewProbe')` udostępnia lokalny obiekt pomiarowy z metodami
`snapshot()` (liczniki widoku), `programs()` i `disable(feature)`. Wywołanie
`disable('baseline')` odtwarza poprzedni stan. Komenda misji pobocznych
`mission nofail on|off` pomija porażkę od alarmu kontraktu i odrodzenie po utracie eskorty.

W trybie debug i w e2e gra wystawia uchwyt (tylko odczyt + komendy):

```ts
interface DebugHandle {
  tick(): number;                        // liczba kroków symulacji
  sceneId(): string;
  query(name: string): unknown;          // dane sceny do testów, np. 'cubeY'
  command(line: string): string;         // konsola debug, np. 'spawn cube', 'reset'
}
```

## Fizyka — `src/physics/`

```ts
export async function initPhysics(): Promise<typeof import('@dimforge/rapier3d-compat')>; // RAPIER.init() raz
export const CollisionGroup = { World: 1, Player: 2, Enemy: 4, PlayerProjectile: 8, EnemyProjectile: 16, Debris: 32 } as const;
export function interactionGroups(member: number, filter: number): number;  // (member << 16) | filter
```

## Kontrakty F1 (zatwierdzone, do implementacji w zadaniach F1)

Uzasadnienie decyzji: `docs/adr/0003-kontrakty-f1.md`. Zdarzenia dopisuje do `GameEvents` w `src/core/events.ts` zadanie, które je pierwsze emituje (zmiana w core przez Architekta).

### Nowe typy

```ts
// src/core/math.ts
export interface Vec3 { x: number; y: number; z: number }

// src/core/entities.ts
export type Team = 'player' | 'enemy' | 'neutral'; // zdefiniowany w events.ts, re-eksport z entities.ts
export class EntityRegistry {
  constructor(bus?: EventBus);
  setTeam(id: EntityId, team: Team): void;              // odbity pocisk
  unbindCollider(colliderHandle: number): void;
  create(kind: string, team: Team): EntityId;          // emituje entity_spawned
  destroy(id: EntityId): void;                         // emituje entity_despawned
  team(id: EntityId): Team | undefined;
  kind(id: EntityId): string | undefined;
  bindCollider(id: EntityId, colliderHandle: number): void;
  byCollider(colliderHandle: number): EntityId | undefined;
  alive(id: EntityId): boolean;
}

// src/core/resource.ts
export class ResourcePool {
  constructor(opts: { max: () => number; regenPerS: () => number; regenDelayS?: () => number; start?: number });
  readonly current: number;
  readonly max: number;
  readonly fraction: number;                           // current / max
  spend(n: number): boolean;                           // false i bez zmian, gdy brakuje
  add(n: number, opts?: { resetDelay?: boolean }): void;                                // obcina do [0, max] // resetDelay: traktuj jak użycie (nagrzanie broni)
  step(dt: number): void;                              // regeneracja po regenDelay od ostatniego spend
}
// Ciepło: ResourcePool, w którym "add" = nagrzewanie, a regeneracja jest ujemna (chłodzenie).
// Logika przegrzania (blokada 1,5 s, aktywne chłodzenie) należy do src/combat/weapons.

// src/combat/damage/ (właściciel: Architekt)
export interface DamageInfo {
  headshot?: boolean; // hurtbox głowy, dla reakcji widoku
  amount: number;
  source: EntityId | null;
  tags: readonly string[];        // '#melee' | '#gun' | '#power' | '#elektrycznosc' | '#heavy' | ...
  point?: Vec3;                   // punkt trafienia (świat)
  dir?: Vec3;                     // kierunek ciosu, znormalizowany
  knockback?: number;             // impuls w N·s, liczony z tuning, nie z kodu
}
export class Health {
  constructor(max: () => number);
  readonly current: number;
  readonly dead: boolean;
  /** Redukcje (blok −70% itp.) stosuje wołający przed apply. Zwraca faktycznie zadane obrażenia. */
  apply(info: DamageInfo): number;
  heal(n: number): void;
}
export class DamageSystem {
  constructor(bus: EventBus, registry: EntityRegistry);
  step(dt: number): void;                              // czas symulacji dla okien nietykalności
  canDamage(source: EntityId | null, target: EntityId, tags?: readonly string[]): boolean;
  health(id: EntityId): Health | undefined;
  /** Jedyna droga zadawania obrażeń. Sprawdza drużyny, emituje damage_dealt / health_changed / enemy_killed / player_died. */
  deal(target: EntityId, info: DamageInfo): number;
  register(id: EntityId, health: Health, opts?: { stats?: Stats; invulnMs?: () => number; outgoing?: () => number }): void; // outgoing źródła przed guard/damageTaken celu, poza #hazard i #status; domyślnie 1
  unregister(id: EntityId): void;
}

// src/combat/weapons/projectiles.ts
export interface ProjectileSpec { owner: EntityId; team: Team; origin: Vec3; dir: Vec3; speed: number; damage: number; tags: readonly string[] }
export interface ProjectileSystem {
  spawn(spec: ProjectileSpec): EntityId;               // z puli; emituje projectile_spawned
  reflect(id: EntityId, newOwner: EntityId, newTeam: Team, dir: Vec3, opts?: { speedMult?: number; damageMult?: number }): void; // emituje projectile_reflected
  /** Przechwytywanie trafień przed obrażeniami (parowanie #10). true = przejęte. */
  addInterceptor(fn: (hit: ProjectileHit) => boolean): () => void;
  step(dt: number): void;                              // sweep, trafienia przez DamageSystem.deal
  forEachActive(cb: (id: EntityId, pos: Vec3, dir: Vec3, team: Team, visualScale: number, fireball: boolean) => void): void; // dla renderu (InstancedMesh)
}

// src/render/materials.ts
export type MaterialKind = 'world' | 'enemy' | 'enemyGlow' | 'interactive' | 'player' | 'power';
export function getMaterial(kind: MaterialKind): import('three').Material;
/** Podmienia materiały w modelu glTF według nazw mat_* (patrz docs/assets.md). */
export function applyStyle(root: import('three').Object3D): void;

// src/render/renderWarmUp.ts — rozgrzewka renderu za ekranem ładowania (kompilacja shaderów, tekstury)
export type RenderWarmUp = (cancelled: () => boolean) => Promise<void>;
export function setRenderWarmUp(value: RenderWarmUp | undefined): void; // tylko main.ts (undefined przy dispose)
/** Pusta bez zarejestrowanego renderera; limit `tuning.ui.renderWarmUpTimeoutMs`. Woła main.ts po `scene.init()`
 *  oraz scena z własnym ekranem ładowania (RunScene po `room.init()`), przed zdjęciem ekranu. */
export function warmUpRender(timeoutMs?: number): Promise<void>;
/** Trwa rozgrzewka: `main.ts` nie rysuje wtedy zwykłych klatek. */
export function renderWarmingUp(): boolean;
// src/render/surfaceTextures.ts — każde pobieranie tekstury zgłasza się tu, rozgrzewka na nie czeka
export function trackTexture(loading: Promise<void>): void;
export function texturesSettled(): Promise<void>;
/** Po pokoju: zwalnia tekstury z karty, obrazy zostają. */
export function releaseTextureMemory(): void;
// src/render/outline.ts: StylePipeline.warmUp(scene, camera, cancelled?) — implementacja rozgrzewki.

// src/render/viewmodelLayer.ts — wspólny przebieg koloru, normalnych i maski bloomu.
export function renderWithViewmodel(
  renderer: import('three').WebGLRenderer,
  scene: import('three').Scene,
  camera: import('three').PerspectiveCamera | import('three').OrthographicCamera,
  viewmodelDepth?: import('three').DepthTexture,
): void;
// Rysuje świat i viewmodel do tego samego koloru. Czyści głębię przed drugim przebiegiem.
// Jeżeli podano teksturę, musi mieć rozmiar bieżącego celu renderowania (funkcja tego nie
// sprawdza; niezgodny rozmiar kończy się błędem Three.js, a `StylePipeline.setSize` go pilnuje).
// Wtedy głębia świata zostaje zachowana, a głębia viewmodelu trafia do tej tekstury; przy
// ostatnim wywołaniu cel odzyskuje własną głębię. Przy braku viewmodelu lub celu tekstura
// pozostaje nieużyta. Funkcja przywraca stan renderera, kamery i sceny.
// Warstwa viewmodelu na światłach jest włączana przy pierwszym użyciu, zmianie liczby dzieci
// sceny i okresowo (nie w każdym przebiegu); `invalidateViewmodelLights(scene)` wymusza ją od razu.
// Viewmodel używa klatki świata, własnej bliskiej płaszczyzny (`tuning.camera.viewmodelNearM`)
// i FOV (`tuning.camera.viewmodelFov`, 0 = FOV świata); kamera jest przywracana po przebiegu.
// viewmodelAnchor(camera, point): przesuwa punkt viewmodelu (np. lufę) tak, by kamera świata
// rzutowała go tam, gdzie przebieg rąk; używane przez `FppViewModel.beamOriginFor(camera)`
// i punkt dłoni błyskawicy. Przy `viewmodelFov` = 0 lub równym FOV świata jest to no-op.
// BloomPass.render(renderer, scene, camera, colorTarget?, viewmodelColorDepth?) używa
// obu głębokości koloru do pomijania emisji świata zasłoniętej przez viewmodel.

// src/ui/debugConsole.ts
export function registerCommand(name: string, help: string, run: (args: string[]) => string): () => void;
```

### Zdarzenia dopisywane do `GameEvents`

```ts
// zmienione
damage_dealt: { source: EntityId | null; target: EntityId; amount: number; tags: readonly string[];
                point: Vec3 | null; dir: Vec3 | null; knockback: number; killed: boolean; blocked?: number; headshot?: boolean }; // headshot: bezpośrednie trafienie w hurtbox głowy

// walka i zdrowie (#01)
health_changed: { id: EntityId; current: number; max: number };
player_died: { id: EntityId };

// ruch (#02, #04)
player_jumped: { id: EntityId; double: boolean };
player_landed: { id: EntityId; speed: number };          // prędkość pionowa przy lądowaniu, m/s
dash_used: { user: EntityId; dir: Vec3 };
slide_started: { user: EntityId };
slide_ended: { user: EntityId };

// kamera i czas (#03, #13)
camera_shake: { intensity: number; durationS: number; dir: Vec3 | null };  // intensity 0..1
slowmo: { timeScale: number; durationS: number };

// bronie i pociski (#06)
// Naciąg 0–1, perfect podczas okna premii. Zero po puszczeniu lub przerwaniu.
weapon_link: { owner: EntityId; weapon: string }; // drugi zaczep zamknął pułapkę
weapon_cycle: { weapon: string; owner: EntityId; progress: number }; // 0..1, energia ruchu lub pozostała część zwłoki echa
weapon_echo: { weapon: string; owner: EntityId }; // wtórny impuls, tylko FPP i dźwięk
weapon_draw: { weapon: string; owner: EntityId; progress: number; perfect: boolean };
weapon_fired: { weapon: string; owner: EntityId };
heat_changed: { id: EntityId; current: number; max: number; overheated: boolean };
projectile_spawned: { id: EntityId; owner: EntityId; team: Team };
projectile_reflected: { id: EntityId; newOwner: EntityId; previousOwner?: EntityId }; // previousOwner: strzelec sprzed odbicia
prop_destroyed: { id: EntityId; kind: string; point: Vec3; size: Vec3; dir: Vec3 | null }; // rozbita skrzynia (PropPhysicsSystem); słucha WorldDebris
world_hit: { point: Vec3; normal: Vec3; owner: EntityId; tags: readonly string[] }; // kontakt ze światem (pocisk lub odrzut wroga z #wall); słucha WorldDebris
enemy_wall_slam: { id: EntityId; point: Vec3; normal: Vec3; speed: number }; // prędkość odrzutu w stronę powierzchni w m/s; słucha HitSparks

// wręcz (#07)
melee_swing: { attacker: EntityId; stage: 1 | 2 | 3 | 4 | 'heavy' };  // F2-11: etap 4 = bliźniacze ostrza
melee_blocked: { defender: EntityId; attacker: EntityId | null; amount: number };
melee_parried: { defender: EntityId; attacker: EntityId; point: Vec3; perfect?: boolean }; // sparowany cios wręcz: obrażenia 0, atakujący ogłuszony (meleeParryStunS), point = iskra; zawsze razem z parry_success { projectile: null }

// moce (#11)
resonance_push: { origin: Vec3; forward: Vec3; range: number; cosHalf: number; knockback: number; lift: number }; // udane użycie Pchnięcia; odbiorcy sprawdzają środki rekwizytów tym samym testem stożka
power_cooldown: { power: string; user: EntityId; cooldownS: number };
energy_changed: { id: EntityId; current: number; max: number };
stamina_changed: { id: EntityId; current: number; max: number };
stamina_denied: { user: EntityId; action: 'dash' | 'doubleJump' };
power_denied: { power: string; user: EntityId; reason: 'no_energy' | 'cooldown' | 'too_heavy' | 'out_of_range' | 'jammed' };
power_released: { power: string; user: EntityId }; // F2-09: odnowienie od puszczenia

// wrogowie (#08)
enemy_telegraph: { id: EntityId; kind: string; style?: string; durationS: number; point?: Vec3 }; // style = wariant brzmienia, point = źródło dźwięku
enemy_footstep: { id: EntityId; point: Vec3 }; // B-Z17: krok ukrytego Cienia co `cloak.stepM` drogi, słyszalny i w napisach
enemy_alerted: { id: EntityId; point: Vec3 }; // strażnik sam zauważył gracza (przejście unaware/suspicious → alerted); tylko dźwięk i napis
enemy_shield_hit: { id: EntityId; point: Vec3 | null }; // tarcza Osłaniacza albo bossa przyjęła trafienie; tylko dźwięk
enemy_stunned: { id: EntityId; durationS: number };
enemy_healed: { id: EntityId; sourceId: EntityId; amount: number }; // B-Z13: wiązka Sanitariusza, co krok symulacji; amount = faktycznie odnowione HP
enemy_shielded: { id: EntityId; sourceId: EntityId; amount: number }; // B-Z15: Osłaniacz nałożył tarczę o wytrzymałości amount na wroga id
enemy_shield_down: { id: EntityId; sourceId: EntityId; reason: 'broken' | 'sourceDied' | 'targetDied' | 'outOfRange' }; // B-Z15: tarcza wroga id zniknęła
enemy_summoned: { id: EntityId; sourceId: EntityId; enemyId: string }; // B-Z15: Wzywacz sourceId przyzwał wroga id (nie wchodzi do licznika fali)

// arena (#16)
wave_started: { wave: number; count: number };
wave_cleared: { wave: number };
wave_last_kill: { wave: number; id: EntityId };
```

Konwencja: czasy w zdarzeniach w sekundach z sufiksem `S` (`durationS`), wyjątek `hitstop.ms` (milisekundy, bo tak się je stroi).

## Kontrakty F2 (zatwierdzone 2026-11-14, ADR 0004)

Zadania: `docs/issues/F2/README.md`. Zdarzenia i akcje wejścia dopisuje do kodu zadanie F2-01 (Architekt) z góry, żeby zadania równoległe nie zmieniały `src/core/`.

### Statusy (F2-01, F2-02)

```ts
// src/combat/damage/types.ts
export interface StatusApplication { id: string; durationS: number; stacks?: number } // stacks domyślnie 1
export interface DamageInfo { /* …jak w F1… */ statuses?: readonly StatusApplication[] }

// src/combat/damage/damageSystem.ts
class DamageSystem {
  /** Statystyki celu przekazane w register (StatusSystem nakłada na nie modyfikatory). */
  stats(id: EntityId): Stats | undefined;
}

// src/combat/status/statusSystem.ts (definicje: src/data/statuses/*.json, zod)
export interface StatusQuery {
  has(target: EntityId, status: string): boolean;
  stacks(target: EntityId, status: string): number;
  remaining(target: EntityId, status: string): number; // s, 0 gdy brak
}
export class StatusSystem implements StatusQuery {
  constructor(bus: EventBus, damage: DamageSystem, deps: {
    position(id: EntityId): Vec3 | null;          // dla wyładowań w promieniu
    targets(): readonly EntityId[];               // potencjalne cele wyładowań
  }, defs?: ReadonlyMap<string, StatusDefinition>);
  step(dt: number): void;                         // czas symulacji (dt = 0 w hitstopie)
  /** Tylko StatusSystem (z damage_dealt), testy i komendy debug. Zaimplementowane w F2-02. */
  apply(target: EntityId, app: StatusApplication, source: EntityId | null): boolean; // czy nałożono status
  list(target: EntityId): ActiveStatus[];         // { id, stacks, remainingS, source } — HUD, debug
  clear(target: EntityId): void;                  // śmierć, despawn
  reset(): void;                                  // nowy run
  dispose(): void;
}
export const STATUS_TAG = '#status'; export const STUNNED = 'stunned';
// Nakładanie wyłącznie z damage_dealt.statuses (tylko gdy amount > 0 i killed = false).
// Obrażenia statusów: DamageSystem.deal, source = nakładający, tagi statusu + '#status', bez statuses.
```

### Bronie (F2-03, F2-04)

```ts
// src/combat/weapons/weaponSchema.ts — unia po fireMode (zod discriminatedUnion)
interface WeaponBase {
  id: string; name: string;                       // name: tekst UI (pl)
  tags: string[]; statuses?: StatusApplication[];
  overheatNova?: { radiusM: number; damage: number; knockback: number };
  activeCooling?: { windowStartS?: number; windowDurationS?: number; bonusS?: number; penaltyS?: number };
  // Obecność pola włącza chłodzenie. Pominięte czasy pochodzą z tuning.weapons.activeCooling.
}
interface ShotWeaponBase extends WeaponBase {
  fireMode: 'projectile' | 'spread' | 'pierce' | 'lob';
  damage: number; fireRateHz: number;
  automatic: boolean;                             // false = jeden strzał na wciśnięcie
  heatPerShot: number;
}
interface ArcWeaponDefinition extends WeaponBase {
  fireMode: 'arc'; automatic: true; damage: number; fireRateHz: number; heatPerShot: number;
  rangeM: number; chainCount: number; chainRadiusM: number; chainFalloff: number;
}
interface BeamWeaponDefinition extends WeaponBase {
  fireMode: 'beam'; automatic: true;
  dps: number; heatPerS: number; rangeM: number; tickHz: number;
}
// projectile: projectileSpeed, projectileLifetimeS, spreadDeg
// spread:     + pellets (≥ 2)
// pierce:     + pierceCount (≥ 1), pierceFalloff (0..1)
// beam:       osobny wariant BeamWeaponDefinition; bez damage/fireRateHz/heatPerShot i pól pocisku
// lob:        projectileSpeed, projectileLifetimeS, spreadDeg, gravity, radiusM, explosionDamage
// lob: opcjonalnie sticky oraz cluster { count, damage, radiusM, scatterM }.
// Rozszczepiacz dodaje onKillSplit { count, damageScale, coneDeg } do projectile/pierce.
// damage = obrażenia bezpośrednie; explosionDamage = obrażenia obszarowe; statuses przekazywane do wybuchu

// src/combat/weapons/weapon.ts
export interface WeaponInput { triggerHeld: boolean; triggerPressed?: boolean; origin: Vec3; dir: Vec3; coolingPressed?: boolean }
// coolingPressed pobieramy z input.pressed.has('coolWeapon') dla dobytej broni. Domyślny klawisz G.
export type CoolingPhase = 'waiting' | 'window' | 'late' | 'penalty' | 'success';
export interface WeaponDeps {
  projectiles: Pick<ProjectileSystem, 'spawn'> & Partial<Pick<ProjectileSystem, 'nearbyTargets' | 'wallBetween'>>;
  ownerPosition?(): Vec3;
  /** F2-04: promień lasera — pierwszy trafiony collider (wróg albo ściana). */
  castBeam?(origin: Vec3, dir: Vec3, rangeM: number): { target: EntityId | null; distance: number; point: Vec3; headshot?: boolean };
  damage?: DamageSystem;
}
export class Weapon {
  constructor(owner: EntityId, ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>, stats: Stats,
              deps: WeaponDeps, definition: WeaponDefinition, team?: Team);
  readonly definition: WeaponDefinition;
  readonly heat: ResourcePool; readonly overheated: boolean; readonly shots: number;
  readonly coolingPhase: CoolingPhase | undefined; // odczyt dla HUD i poligonu podczas aktywnej blokady
  readonly beam: { active: boolean; from: Vec3; to: Vec3 } | null;
  step(dt: number, input: WeaponInput): void;
  cool(dt: number): void;                       // nieaktywna broń: chłodzenie i zegary bez zdarzeń; zwalnia spust/promień
  vent(amount: number | 'full'): void;          // F2-17: natychmiastowe schłodzenie (synergia cool_weapon); przy zerze zdejmuje blokadę, emituje heat_changed
  reset(): void;
}
export class Blaster extends Weapon {} // zgodność z F1: dane blastera, to samo zachowanie
export const weaponDefinitions: ReadonlyMap<string, WeaponDefinition>; // src/data/weapons/*.json (bez plasmaBlade)

// src/combat/weapons/projectiles.ts — rozszerzenie ProjectileSpec
interface ProjectileSpec { /* …F1… */
  statuses?: readonly StatusApplication[];
  pierce?: { count: number; falloff: number };    // F2-03
  gravity?: number;                               // F2-04, m/s² w dół
  explode?: { radiusM: number; damage: number; tags: readonly string[]; statuses?: readonly StatusApplication[] }; // F2-04
}
```

### Moce (F2-05 … F2-09)

```ts
// src/combat/powers/power.ts
export interface PowerInput { pressed: boolean; held: boolean; released: boolean }
export interface Power {
  readonly def: PowerDefinition;
  readonly cooldownRemaining: number;
  readonly active: boolean;                       // trwa działanie (Bariera, Skupienie, trzymanie Chwytu)
  step(dt: number, input: PowerInput): void;
  reset(): void;
}
export interface PowerDeps {
  owner: EntityId; bus: EventBus; tuning: Tuning;
  damage: DamageSystem; energy: PlayerEnergy;
  aim(): { origin: Vec3; dir: Vec3 };
  targets(): readonly PushTarget[];               // { id, position, physical?: boolean }; physical wyłącza timer testowych manekinów
  castWall(origin: Vec3, dir: Vec3, maxDistance: number): number | null;
  projectiles?: ProjectileSystem;                 // Bariera
  grab?: GrabPhysics;                             // Chwyt (F2-09)
  statuses?: StatusQuery;                         // blokada aktywacji przez jammed (Z16)
  feel?: FocusControl;                            // Skupienie (F2-06)
}
export type PowerFactory = (def: PowerDefinition, deps: PowerDeps) => Power;

// src/combat/powers/registry.ts — definicje z src/data/powers/*.json, unia po `kind`
// (`powerDefinitions` i `loadPower*` mieszkają w `definitions.ts`; rejestr je reeksportuje)
// kind: 'cone' (Pchnięcie, Fala uderzeniowa) | 'chain' | 'barrier' | 'grab' | 'focus'
export const powerDefinitions: ReadonlyMap<string, PowerDefinition>;
export function registerPowerKind(kind: string, factory: PowerFactory): void;
export function createPower(id: string, deps: PowerDeps): Power;

// src/combat/powers/slots.ts
export class PowerSlots {
  constructor(slots: readonly (Power | null)[]);  // [0] = 'power' (F), [1] = 'power2' (E), [2] = 'power3' (C)
  get(slot: number): Power | null;
  step(dt: number, input: InputSnapshot): void;
  reset(): void;
}
// ResonancePush zostaje jako eksport (kind 'cone' z danymi push.json) — sceny F1 bez zmian.
// Wspólna baza: koszt (PlayerEnergy.spend), odnowienie, power_denied, power_used, kolejka wciśnięcia w hitstopie.
```

Definicje `kind: 'focus'` i `kind: 'barrier'` mają wspólne pola
`id`, `name`, `cost`, `cooldownS`, `tags` oraz dodatnie `durationS`.
Skupienie dodaje `worldScale` (0 < wartość ≤ 1) i `drainPerS` (≥ 0).
Bariera dodaje `arcDeg` (0 < wartość ≤ 360, pełny kąt) i `costPerReflect` (≥ 0).
`step(dt, input)` obu mocy dostaje czas gracza (`ctx.feel.playerDt(dtSim)`).
Skupienie pobiera koszt startowy, potem `drainPerS × dt`, a odnowienie zaczyna
przy zakończeniu. Ponowne wciśnięcie lub brak energii kończy je zdarzeniem
`focus { worldScale, durationS: 0 }`. Reset także kończy aktywne Skupienie.
Bariera ignoruje ponowne wciśnięcie, a odnowienie zaczyna przy aktywacji.
Interceptor przyjmuje tylko trafienia w `owner` od drużyny `enemy`; kierunek
do pocisku to `-hit.dir`, porównywany z kierunkiem patrzenia w pełnym 3D.
Odbija przez `reflect` do pozycji strzelca z `targets()` (gdy strzelca już
nie ma, w kierunku przeciwnym do lotu), z właścicielem `owner` i drużyną
`player`. Brak energii odczepia interceptor i przepuszcza bieżące trafienie.
Promienie i obrażenia obszarowe omijają interceptor pocisków.
`BarrierPower.reflectionFlashS` to pozostały czas błysku (tylko odczyt dla
renderu, odliczany w symulacji); `BarrierRenderer.render(power, pose)` czyta
`active` i ten czas. Reset i koniec działania usuwają interceptor.
`PowerBase` udostępnia podklasom `cooldownOnActivation` oraz `startCooldown()`
do wspólnego naliczania odnowienia od końca mocy podtrzymywanej.

`startCooldown()` emituje `power_cooldown: { power: string; user: EntityId;
cooldownS: number }`. HUD zaczyna odliczanie wyłącznie od tego zdarzenia;
`power_used` nadal oznacza udaną aktywację, bez rozpoczęcia odnowienia Skupienia.
Naturalny koniec Skupienia również emituje `focus { worldScale, durationS: 0 }`.
Wciśnięcie odebrane podczas działania zachowuje swoje znaczenie po hitstopie
i na granicy wygaśnięcia: Skupienie wyłącza, Bariera ignoruje (bez odmowy i kosztu).
Opłacenie kroku do dokładnie zerowej energii nie kończy Skupienia przed czasem;
kończy je dopiero brak środków na kolejny krok lub upływ czasu.

`GameLoop` nie udostępnia stanu hitstopu. `FeelSystem` śledzi maksymalny
pozostały czas z tych samych zdarzeń `hitstop`, aby odliczanie aktywnego
Skupienia i jego spowolnienia nie zużywało czasu hitstopu. Slowmo bez
Skupienia nadal odlicza czas rzeczywisty jak w F1.

`ProjectileSystem.reflect` czyści historię trafionych celów i odnawia czas
życia do `lifetimeS` zapisanej przy spawnie (także dla wartości domyślnej).

### Skupienie — skala czasu gracza (F2-06)

```ts
// src/core/feel.ts
export interface FocusControl { readonly focusActive: boolean }
class FeelSystem implements FocusControl {
  playerTimeScale: number;                        // domyślnie 1
  /** dt dla gracza (ruch, ostrze, broń, moce): dtSim / worldScale × playerTimeScale, max SIM_DT × 2; 0 w hitstopie. */
  playerDt(dtSim: number): number;
}
// GameContext.feel?: Pick<FeelSystem, 'playerDt' | 'focusActive'>   (zaimplementowane w F2-06; main.ts ustawia ctx.feel)
// focus { durationS: 0 } kończy Skupienie przed czasem; po Skupieniu powrót świata też nie spowalnia gracza.
// Zdarzenie focus { worldScale, durationS } — kumulacja ze slowmo jak w F1 (mocniejsze wygrywa).
```

### Wręcz (F2-10, F2-11)

Z5: `BladeDeps.attackSpeed?: () => number` i `WeaponDeps.attackSpeed?: () => number`
odczytują mnożnik szybkości (brak = 1), ograniczony przez `tuning.melee.attackSpeedMin/Max`.
`SynergyContext.stats: Stats | readonly Stats[]` — czasowe modyfikatory trafiają do wszystkich instancji.

F2-10: opcjonalne zależności `BladeDeps` (brak = nowe akcje wyłączone):
`querySegment(from: Vec3, to: Vec3, radius: number, dashCut: boolean, fallbackDir?: Vec3): Hurtbox[]`,
`castWall(origin: Vec3, dir: Vec3, max: number): number | null`,
`hurtboxPosition(box: Hurtbox): Vec3 | null` (środek trafionego collidera;
fallback: istniejące `positionOf(entity)`, bez obu punkt trafienia jest pomijany),
`dashActive(): boolean`. `querySegment` zwraca hurtboxy wroga przecinające kapsułę
rzutu albo pas dash-cięcia (szerokość = 2 × radius, wysokość = dashCutHeightM).
Start dashu ostrze zapisuje z `dash_used` (punkt oczu przed ruchem).
Aktywność dashu jest czytana po kroku gracza przez `getState().dashS`;
kontroler nie wymaga zmian. Tor kończy się w ostatnim kroku dashu.
`BladeView.state` rozszerzone o `throwing` i `dashCut`.
`BladeView.flight` = null albo `{ previous: Vec3, position: Vec3,
previousAgeS: number, ageS: number, returning: boolean }` — do interpolacji renderu.
`BladeView.wave` jest opcjonalna. Udostępnia `previous`, `position`, `dir`, `width`,
`previousRemainingM` i `remainingM` do interpolacji fali cięcia oraz `impactAgeS`
(`null` w locie, czas od uderzenia w ścianę w sekundach). Po uderzeniu pozycja
pozostaje na końcu toru przez `tuning.vfx.hitFlashS`.
Jedno dash-cięcie na dash; `dashCutGraceS` odliczane w czasie gracza.
`fallbackDir` zachowuje kierunek dashu/celowania przy zerowym odcinku.
Bufory rzutu i ataku używają `tuning.melee.attackBufferMs`, zamrożone w hitstopie.
Nowe akcje mogą zacząć się w idle, bloku lub recovery lekkiego ciosu;
nie przerywają ładowania ani całego ciężkiego ciosu (włącznie z recovery).
Rzut czeka na zakończenie dash-cięcia. Warunki dash-cięcia są ponownie
sprawdzane przy wykonaniu buforowanego ataku. Cios i nowa akcja nie zadają
obrażeń w tym samym kroku przejścia między stanami.

```ts
// src/combat/melee/bladeSchema.ts — rozszerzenie BladeDefinition (pola opcjonalne, F1 bez zmian)
throw?: { damage: number; speed: number; rangeM: number; radiusM: number; returnSpeed: number };
dashCut?: { damage: number; widthM: number; knockback: number };
heavyShape: 'arc' | 'spin';                       // F2-11: domyślnie 'arc'; dwustronne = 'spin' (kula o promieniu heavy.reach wokół oczu)
timeScale: number;                                // F2-11: mnożnik czasu faz ciosu (domyślnie 1; bliźniacze 0.7, dwustronne 1.2)
parryArcDeg?: number;                             // F2-11: kąt odbijania pocisków (brak = tuning.melee.parryArcDeg)
model?: string;                                   // F2-11: /assets/models/<model>.glb (fallback plasma_blade.glb, potem bryła)
offhand: boolean; doubleEnded: boolean; lengthScale: number;  // F2-11: wskazówki widoku FPP (druga dłoń, ostrze z obu stron, długość)
// Warianty: src/data/blades/*.json (plasmaBlade, twinBlades, staffBlade), `bladeDefinitions: ReadonlyMap<string, BladeDefinition>`,
// `resolveBlade(loadoutBlade, override?)` — nadpisanie (?blade= / ekran buildu) wygrywa z Loadout.blade; nieznane id nadpisania ignorowane.
// BladeDeps.queryArc(reach, width, shape?: 'arc' | 'spin') — spin = obrót 360° (odrzut od gracza, nie w kierunku patrzenia).
// PlasmaBlade.definition (odczyt) i setDefinition(def) (zmiana wariantu: reset stanu).
```

### Wrogowie (F2-02, F2-12, F2-14)

F2-14: `DamageTargetOptions.guard?: (info: DamageInfo) => number` zwraca
mnożnik 0–1. `DamageSystem.deal` woła go po filtrze drużyn i nietykalności,
przed `damageTaken`. Wynik ≤ 0 blokuje trafienie: zwrot 0, bez `damage_dealt`
i pozostałych zdarzeń obrażeń. Bez `guard` mnożnik wynosi 1.

`DamageSystem.addGuard(target, guard) => () => void` dokłada obronę niezależną
od `register` (można wołać przed i po rejestracji celu); mnożniki są
mnożone z `opts.guard`. Właściciel musi wywołać zwróconą funkcję w `dispose`.
Guard może synchronicznie emitować zdarzenia (np. `melee_parried`), więc
atakujący po `deal` nie może zakładać, że jego hitbox nadal istnieje.

`kind: 'shielder' | 'executor'` używa klasy `Assaulter`. Opcjonalne dane:
`shield: { arcDeg, downS, blocksTags }`, `parry: { cooldownS }`,
`attackTags` (domyślnie `['#melee']`). `EnemySnapshot.shieldUp?: boolean`
informuje widok o podniesionej tarczy. `#heavy` w `attackTags` wybiera
`enemy_telegraph.kind: 'heavy'` i przechodzi do tagów ciosu.

Tarcza blokuje wskazane tagi z przedniego łuku (kąt między `-info.dir`
a kierunkiem patrzenia ≤ `arcDeg/2`); bez `dir` przepuszcza trafienie.
Ciężki cios z przodu przepuszcza i opuszcza tarczę na `downS`.
Ogłuszenie i `statuses.has(id, 'overload')` wyłączają tarczę.
Parowanie blokuje lekki `#melee` tylko w `idle/chase`, bez ogłuszenia,
raz na `cooldownS`. W zasięgu celu rozpoczyna kontrę, jeśli otrzyma token
`melee` dyrektora (bez dyrektora zawsze). Obie obrony emitują
`melee_blocked { defender, attacker: info.source, amount: info.amount }`.
Proporcje tarczy (`animation.shieldSizeM`) i ostrza
(`animation.bladeSizeM`) są wektorami `{ x, y, z }` w danych.

```ts
// src/enemies/types.ts — rozszerzenie EnemyDependencies
statuses?: StatusQuery;                           // ogłuszony (status 'stunned') nie atakuje
director?: EnemyDirectorApi;

// src/enemies/director.ts (zaimplementowane w F2-12)
export type TokenKind = 'melee' | 'shot';
export interface EnemyDirectorApi {
  requestToken(id: EntityId, kind: TokenKind): boolean; // true = może atakować teraz; kolejka FIFO, wołać co krok
  releaseToken(id: EntityId): void;               // koniec ataku, śmierć, ogłuszenie
  slot(id: EntityId, kind: TokenKind, radiusM: number): Vec3 | null; // kąt od dyrektora, promień wroga; wołać co krok
}
export const directorConfigSchema; // zod: attackTokens, shotTokens, maxHoldS, reassignS, probeHeightM,
                                   // slots: { melee: { count, offsetDeg }, shot: { count, offsetDeg } }
export class EnemyDirector implements EnemyDirectorApi {
  constructor(bus: EventBus, config: DirectorConfig, deps: {
    target(): { id: EntityId; position: Vec3 } | null;
    position(id: EntityId): Vec3 | null;
    clear?(from: Vec3, to: Vec3): boolean;        // false = świat zasłania slot
  });
  step(dt: number): void;                         // po krokach wrogów; dt = 0 nic nie zmienia
  forget(id: EntityId): void; snapshot(): DirectorSnapshot; reset(): void; dispose(): void;
}
// Zwalnia sam przy enemy_killed, entity_despawned, enemy_stunned i status_applied 'stunned'.

// src/enemies/manager.ts
new EnemyManager(ctx, deps, { director?: DirectorConfig }); // manager tworzy dyrektora, wstrzykuje
                                                            // deps.director i krokuje go po wrogach
readonly director: EnemyDirector | null;
// Dane: `director` w src/data/scenes/*.json; `flankDistanceM` w danych Szturmowca.

// F2-13: archetypy 'sniper' (klasa Gunner z danymi: aimLockS, laserSight, projectileTags)
// i 'drone' (klasa Drone, blok `drone` w danych). EnemySnapshot.aim?: Vec3 — punkt celowania.
// src/enemies/views.ts
export interface EnemyViewLike { readonly root: Object3D; render(alpha: number, frameDt?: number): void; dispose(): void }
export function createEnemyView(enemy: Enemy, loadModels?: boolean): EnemyViewLike; // DroneView albo EnemyView
```

### Ekwipunek i synergie (F2-15, F2-16)

```ts
// src/progression/loadout.ts — src/data/loadouts/*.json
export interface Loadout { id: string; name: string; blade: string; weapons: string[]; powers: string[]; tags: string[]; startHeld: HeldKind; startWeapon?: string }
// Indeks w weapons po normalizacji. Przy starcie z bronią wybiera startWeapon, domyślnie 0.
export function startWeaponIndex(loadout: Loadout): number
// weapons: 1–3 id broni; powers: 1–2 id mocy; tags: np. '#build_blade' (wymagania synergii)
// Walidacja znanych id (ostrze: dowolne id z bladeDefinitions), bez powtórzeń broni, mocy i id ekwipunków.
export const loadoutSchema: z.ZodType<Loadout>;
export function loadLoadout(data: unknown): Loadout;
export function loadLoadoutDefinitions(data: readonly unknown[]): ReadonlyMap<string, Loadout>;
export const loadoutDefinitions: ReadonlyMap<string, Loadout>;
// Arena: ?loadout=<id>, domyślnie classic; nieznane id → classic i console.warn w debug.
// ?blade=<id> (arena, melee-test i jego warianty) nadpisuje ostrze ekwipunku (F2-11).
// weapon_switched.slot: indeks 0–2; po zdarzeniu scena emituje heat_changed wybranej broni.
// Hud: opcja loadout (weapons, powers), setLoadout(loadout) przy resecie;
// Hud.setCoolingHint(phase: CoolingPhase | undefined) wyświetla fazę dobytej broni w jej wskaźniku przegrzania.
// step(dt) odlicza odnowienia wyłącznie ze zdarzeń power_cooldown { power, user, cooldownS }, w czasie gracza.

// src/progression/synergies.ts — src/data/synergies/*.json
export class SynergySystem {
  constructor(bus: EventBus, ctx: SynergyContext, defs?: readonly SynergyDefinition[]);
  setTags(tags: readonly string[]): void;         // tagi ekwipunku (później implantów F3)
  reset(): void; dispose(): void;
}
// efekty: add_energy | cool_weapon | stat_modifier_timed | chain_on_hit | heal | explode | apply_status_area (ADR 0004 pkt 5)
```

Z4: `SynergyContext` dodaje opcjonalne `heal(amount: number): void`, `userPosition(): Vec3 | null` i `applyStatus(target: EntityId, app: StatusApplication): boolean` (czy nałożono status); brak wymaganej funkcji pomija efekt bez wyzwolenia i odnowienia. `heal` wymaga dodatniego `amount`; `explode` przyjmuje `at: 'target' | 'user'`, dodatni `radiusM`, nieujemne `damage`, opcjonalny nieujemny `knockback` i `tags`, zadaje obrażenia w promieniu ze źródłem użytkownika i tagiem `#synergy`, emituje `explosion`. `apply_status_area` przyjmuje takie samo `at`, nieujemny `radiusM` (0 = wyłącznie cel zdarzenia), istniejący `status`, dodatni `durationS` i opcjonalne całkowite `stacks >= 1`. `at: 'target'` jest dozwolone tylko przy `enemy_killed` i `damage_dealt`. `when.targetIsUser?: boolean` jest dozwolone tylko przy `damage_dealt`: `true` wybiera obrażenia otrzymane przez użytkownika, `false` lub brak zachowuje filtr `source === user`. Wyzwalacze implantów z nowymi efektami wymagają `cooldownS`. Scena przekazuje źródło użytkownika do `StatusSystem.apply` i emituje `health_changed` po leczeniu.

### Ekran wyboru buildu i fale F2 (F2-17)

```ts
// src/scenes/arena.ts
class Arena {
  constructor(loadModels?: boolean, selectBuild?: boolean);  // rejestr scen: new Arena(true, true); testy: domyślnie bez ekranu
  chooseLoadout(id: string, bladeId?: string): boolean;  // nowy run od fali 1 z ekwipunkiem + ctx.resume(); bladeId (F2-11) nadpisuje ostrze na cały run; false dla nieznanego id
}
// Stany: 'select' (ekran wyboru, fale stoją, gracz nie krokuje) | 'playing' | 'dead'.
// selectBuild i brak ?loadout= → start w 'select'; ?loadout=<id> pomija ekran.
// Komenda debug `build` (tylko z selectBuild): reset i powrót do ekranu.
// query: 'state', 'synergies' (SynergySystem.active()), 'buildSelect' (czy ekran widoczny), 'blade' (id ostrza runu).
// SynergySystem w arenie: tagi z Loadout.tags przy każdym resecie; stats = PlayerController.stats
// (tam żyją dashCooldown i moveSpeed), addEnergy → PlayerEnergy.add, coolWeapon → aktywna broń vent().

// src/ui/buildSelect.ts — teksty i lista kart w src/data/ui/buildSelect.pl.json
// F2-11: rząd „Ostrze:” (blade.options w JSON); onSelect(loadoutId, bladeId?) — bladeId tylko, gdy gracz wybrał wariant.
export function buildOptions(data: unknown, loadouts?, synergies?): { text: BuildSelectText; options: BuildOption[] };
// BuildOption: id, name, description, hybrid, weapons/powers (nazwy), synergies (nazwy aktywnych synergii)
export class BuildSelect {
  constructor(opts: { onSelect(loadoutId: string): void; root?: HTMLElement; data?: unknown });
  readonly visible: boolean; show(): void; hide(): void; dispose(): void;
}
// HudOptions.onChangeBuild?: () => void — przycisk „Zmień build” na ekranie śmierci.
```

### Wejście (F2-01)

Nowe akcje: `power2` (`KeyE`), `weapon1`, `weapon2`, `weapon3` (`Digit1`–`Digit3`), `bladeThrow` (środkowy przycisk myszy, `mouse: "1"`).

### Zdarzenia dopisywane do `GameEvents` (F2-01)

```ts
damage_dealt: { /* …F1… */ statuses?: readonly StatusApplication[] };  // tylko gdy DamageInfo.statuses
status_applied: { target: EntityId; status: string; stacks: number; durationS: number; source: EntityId | null };
explosion: { point: Vec3; radiusM: number; owner: EntityId; tags: readonly string[] }; // F2-04
status_expired: { target: EntityId; status: string };
focus: { worldScale: number; durationS: number };
weapon_switched: { owner: EntityId; weapon: string; slot: number };
blade_thrown: { owner: EntityId };
blade_returned: { owner: EntityId };
synergy_triggered: { synergy: string; user: EntityId };
```

### Przedmiot w ręku (arena)

```ts
// src/combat/heldItem.ts — symulacja bez Three.js i DOM
export type HeldKind = 'blade' | 'gun';
export interface HeldItemView { held: HeldKind; target: HeldKind; swapping: boolean; swapT: number }
export class HeldItem {
  constructor(bus: EventBus, owner: EntityId, tuning: Tuning, start: HeldKind);
  get held(): HeldKind;
  renderAim(alpha: number): number; // interpolacja ADS dla kamery, rąk i HUD
  view(): HeldItemView; // swapT 0..1, 1 = bez zamiany
  requestGun(): void;
  requestToggle(): void;
  forceBlade(): void; // natychmiast, kasuje zamianę i bufor
  reset(start: HeldKind): void; // natychmiast, publikuje stan, kasuje zamianę i bufor
  step(dt: number, input: InputSnapshot, ctx: { bladeBusy: boolean }): {
    bladeInput: InputSnapshot; triggerHeld: boolean;
  };
  dispose(): void; // odpina nasłuch weapon_switched
}
// GameEvents:
held_item_changed: { owner: EntityId; held: HeldKind; weapon: string | null };
// Id broni HeldItem zapamiętuje z weapon_switched dla owner; arena publikuje je przed reset().
// Przy ostrzu weapon = null; przy broni = id wybranego slotu.
// Nowa akcja Action: swap (KeyR), usuwa shoot. attack (LPM) = atak/spust.
// Loadout: startHeld opcjonalne w JSON, domyślnie 'blade' po walidacji.
// tuning.hands: swapS — czas gracza; parametry renderu opisane w systems/hands.md.
// Arena.heldView(): HeldItemView; query('heldItem') zwraca ten sam stan.
// Komenda areny: hold blade|gun — natychmiastowy reset samego stanu ręki.
```

Arena rozdziela wejście przed PlasmaBlade.step i Weapon.step. Nowe naciśnięcie
ataku podczas już trwającej zamiany (dt > 0) kończy ją i trafia w tym samym
kroku do przedmiotu docelowego. Trzymanie spustu i klik w kroku rozpoczęcia
nie skracają zamiany. PPM (w zamianie) i środkowy przycisk przerywają zamianę,
przywracają ostrze i przekazują wejście w tym samym kroku. `bladeBusy` oznacza stan
inny niż idle, z wyjątkiem throwing (lot nie blokuje zamiany). Żądanie
ostrze → broń czeka na koniec ruchu ostrza i nie wygasa; do tego czasu `bladeInput` nie ma ataku. Klawisz 1 żąda ostrza (`HeldItem.requestBlade()`),
2/3 wybierają broń ze slotu głównego / podręcznego (`weaponKeyTarget` z `weaponSlots.ts`)
przed żądaniem broni; zmiana broń → broń nie uruchamia zamiany. Nietrzymane bronie
wyłącznie stygną. HUD słucha held_item_changed i przygasza blok broni przy ostrzu.

## Kontrakty F3 (zatwierdzone 2026-11-14, ADR 0005)

F3-08: `src/world/threat.ts` eksportuje `planWaves: RoomPlanner['planWaves']`
oraz `roomPlanner: RoomPlanner`. Planer przyjmuje główny RNG runu i sam tworzy
`fork('room:<nodeId>')`. Obsługuje combat/elite; błędna konfiguracja powoduje błąd.
Sekcja threat dodaje opcjonalne `waveWeights` (domyślnie [1, 1.3, 1.6]) oraz
`pacing[type]` (domyślnie firstBreakS=2, breakS=4, spawnIntervalS=0.8).
Opcjonalne pole sektora `eliteGuarantee` wskazuje ID wroga gwarantowanego w ostatniej
fali węzła `elite` (domyślnie `executor`). Ładowanie sektora odrzuca nieznane ID.
Planer odejmuje `threatCost` tej jednostki przed podziałem budżetu na fale.
Szczegóły: `docs/systems/threat.md`.

### Boss (F3-16) — `src/enemies/boss.ts`

`Boss` implementuje `Enemy`; `EnemyManager.spawn('securityChief', position)` korzysta
z istniejących `EnemyDependencies` (wymagane `projectiles`). `boss_spawned` emituje
po rejestracji zdrowia; `boss_phase` tylko przy zmianie fazy, numerowanej od 1.
`phase` zwraca numer fazy; `setPhase(n): boolean` to debug: ustawia fazę i jej HP,
przerywa atak, uruchamia `tuning.enemies.phaseShiftS` i emituje `health_changed`.
`enemySchema.boss` zawiera nazwę, skalę modelu, wylot pocisków i fazy
`{ hpThreshold, patterns }`; progi to malejące ułamki maksymalnego HP, pierwszy 1.
Wzorce `slam` i `fan` mają własne czasy zapowiedzi, regeneracji i odnowienia.
`slam` emituje `enemy_telegraph.kind: 'slam'`, `fan` — `'aim'`; faza przerywa zapowiedź.
Obrażenia przechodzą przez `DamageSystem`, limit progu działa po modyfikatorach.
Scena `boss-test` oraz `ai-test` obsługują komendę `boss phase <n>`.

Wariant `?scene=boss-test&boss=orbisDirector` wybiera Dyrektora Systemów także dla
`boss ttk` i po resecie areny. Bez parametru obowiązuje `securityChief`.
`laser` i `gridHack` emitują `enemy_telegraph` z własnym rodzajem. Od początku
zapowiedzi `EnemySnapshot.field` przechowuje środek poziomej
linii w metrach świata, jej kierunek, połowę długości i promień albo środek i promień pola
zagłuszenia oraz punkt teleportu z `EnemyManagerOptions.spawnPoints`.
Geometrię odczytują zarówno render, jak i rozstrzygnięcie trafienia.
`getTarget().height?` podaje aktualną pełną wysokość kapsuły gracza.
Trafienie pola przechodzi przez `DamageSystem` ze statusem `jammed`.
Boss z `counterOnReflect` po trafieniu własnym odbitym pociskiem emituje
`enemy_stunned` i otwiera okno zwiększonych obrażeń przez modyfikator `damageTaken`.

**Boss2.** Wzorce `swarm` (pola `summon` + `heightM`) i `malfunction` (`shotCount`,
`projectileSpeed`, `projectileLifetimeS`, `stallS`, `vulnerableMult`, pola ciężkiego pocisku);
`fan` i `malfunction` mają opcjonalne `visualScale`, `projectileTags`, `explode`.
`bossSchema`: `view: 'scrapMech'` (widok bez GLB, `createEnemyView`), `alternateMuzzle`. Strzelec z dwoma pistoletami ma w danych `muzzleLeft`: kolejne strzały idą na zmianę z `muzzle` i `muzzleLeft`, a snapshot podaje `shotLeft` dla ostatniego strzału.
`droneFields`: `look` (`scrapBot` | `kamikaze` | `bomb`) i `kamikaze` (`triggerM`, `blastRadiusM`, `fuseS`,
`weaveRadS`). `enemySchema.bossMinion`. `ProjectileSpec.visualScale`; `forEachActive` podaje ją
jako piąty argument. Telegrafy `enemy_telegraph.kind` = `'swarm'` / `'malfunction'`. Debug:
`boss respawn [id]` w `RoomScene`.

**B-Z11.** Mechaniki specjalne Szturmowca (`kind: 'assaulter'`, najwyżej jedna na wroga): opcjonalne bloki
`explode { armRangeM, fuseS, radiusM, damage, falloff, hurtsEnemies }`,
`leap { minRangeM, maxRangeM, windupS, airS, apexM, hitRadiusM, damage, landRecoverS, cooldownS }`,
`charge { minRangeM, maxRangeM, windupS, speedMS, maxDistanceM, damage, knockback, wallStunS, cooldownS }`.
`EnemySnapshot.move?: EnemyMoveState` (`kind` `fuse|leap|charge`, `phase` `windup|air|run|recover`, `t`,
`durationS`, `from`/`to`, `dir`, `travelledM`, `radiusM`, `lengthM`) — widok rysuje z niego zapowiedzi.
`enemy_telegraph.kind: 'fuse'` (Kamikadze; dźwięk `telegraphFuse`) i `'heavy'` (doskok, szarża).
Wspólny wybuch wrogów: `detonateBlast(bus, damage, spec, targets)` w `src/enemies/explosion.ts`
(emituje `explosion`; tagi `#explosion` + `#kamikaze` dla drona, `#bomber` dla Kamikadze).
`droneFields.look` ma wartość `bomb`.

**B-Z14.** Ładunki strzelców (`kind: 'gunner'`, najwyżej jeden blok na wroga): opcjonalne bloki
`grenade { minRangeM, maxRangeM, speedMS, apexM, fuseS, scatterM, leadFactor, hp, hitRadiusM, noLosCooldownScale, radiusM, damage, falloff, hurtsEnemies }`,
`mortar { minRangeM, maxRangeM, markS, apexM, radiusM, damage, falloff, hurtsEnemies }`,
`rocket { speedMS, turnRateDegS, lifetimeS, hp, hitRadiusM, triggerM, minRangeM, radiusM, damage, falloff, hurtsEnemies }`,
`mines { intervalS, maxMines, armS, triggerM, beepS, despawnS, placeAheadM, hp, hitRadiusM, radiusM, damage, falloff, hurtsEnemies }`.
`EnemyDependencies.ordnance?: OrdnanceSystem` (`src/enemies/ordnance.ts`; tworzy go `EnemyManager`, pole
`manager.ordnance`): `throwGrenade`, `fireMortar`, `fireRocket`, `placeMine`, `items: OrdnanceItem[]`
(stan serializowalny: `kind` `grenade|shell|rocket|mine`, `phase` `flight|fuse|arming|armed|beep`, `ageS`, `durationS`,
`position`, `to`, `dir`, `blast`), `minesOf(owner)`, `clear()`. Ładunek z `hp` jest encją drużyny `enemy`
(rodzaj `ordnance`) z sensorem w grupie `Enemy` i hurtboxem, więc trafia go każda broń gracza; zestrzelony
(`damage_dealt.killed`, bez `enemy_killed`) wybucha w miejscu. Pocisk moździerza nie ma ciała (nie do zestrzelenia).
Wybuch przez `detonateBlast` z tagami `#explosion` + `#grenade|#shell|#rocket|#mine`. Telegrafy
`enemy_telegraph` (`id` = id ładunku): `grenade`, `mortar`, `rocket`, `mineArm`, `mineBeep` (dźwięki
`telegraphGrenade|Mortar|Rocket|MineBeep`). `tuning.enemies.ordnance` (limit naraz, odcinki toru, minimalny lot).
Widok: `OrdnanceView` (`src/vfx/ordnanceView.ts`), tworzony w scenach z `manager.ordnance`. Zapytanie
`enemyMoves` zwraca też ładunki. Przyczyna porażki `ordnance` (`src/data/ui/defeat.pl.json`).

**F3-17.** Wzorce `summon` (`enemyId`, `count`, `maxMinions`, `placement`, `radiusM`) i `shield`
(`durability`, `durationS`, `stunS`, `vulnerableS`, `vulnerableMult`); telegrafy
`enemy_telegraph.kind` = `'summon'` / `'shield'`. Nowe opcjonalne pola
`EnemyDependencies`: `spawnEnemy(id, position): Enemy` i `spawnPoints: Vec3[]` — wypełnia je
`EnemyManager` (`EnemyManagerOptions.spawnPoints`). `Boss`: `shield` (wytrzymałość),
`minionCount`, `forcePattern(kind): boolean` (debug). Brak nowych zdarzeń: złamanie tarczy
emituje `enemy_stunned`, `hitstop` i `camera_shake`. `RoomScene` w trybie bossa (`layout.bossEnemy`)
emituje `room_cleared` po `enemy_killed` bossa; `query('boss')`. Opis: `docs/systems/enemies.md`.

Architektura i decyzje: `docs/adr/0005-petla-runu-f3.md`. Zadania: `docs/issues/F3/README.md`.

### TTK bossa — `src/balance/simulator.ts`

`Boss` przyjmuje zależności walki bez `world` w symulacji stacjonarnej.
W tym trybie adapter pocisków udostępnia `spawn` i `addInterceptor`, a adapter
wezwań opcjonalnie zwraca id sługi, flagę `removed` i jego bieżący stan AI.
Progi, przejścia, czasy wzorców i tarcza nadal należą do `Boss`.

`simulate(attack, enemy, options?)` dla `enemy.kind === 'boss'` używa definicji
`enemy.boss` i `options.settings.enemies.phaseShiftS` (domyślnie z `tuning`).
`SimulationResult.bossTimeline` zapisuje chronologicznie wejścia w fazy
(`kind: 'phase'`) i początki zapowiedzi (`kind: 'pattern'` z `pattern`).
Każdy wpis ma `phase` od 1 oraz `timeS` od startu symulacji. Faza 1 zaczyna się
w chwili utworzenia każdego celu.

`runBalance` udostępnia `bosses`, pojedyncze wyniki `AttackRow.bossResults` w tej
samej kolejności oraz `bossPaths`. Bramkę F2 liczą dotychczasowe `paths` dla paczek
zwykłych wrogów. Scena `boss-test` udostępnia komendę `boss ttk` z TTK i osią
czasu dla blastera, liczone z bieżącym strojeniem.

### Wspólne typy runu — `src/core/runTypes.ts`

```ts
export const NODE_TYPES = ['combat', 'elite', 'shop', 'rest', 'boss'] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export interface MapNode {
  id: string;
  layer: number;
  index: number;
  type: NodeType;
  next: string[];
}

export interface SectorMap {
  sectorId: string;
  layers: MapNode[][];
}

export const RARITIES = ['common', 'rare', 'epic'] as const;
export type Rarity = (typeof RARITIES)[number];

export type RunOutcome = 'victory' | 'death';

export interface RunDamageStats {
  melee: number;
  power: number;
  gun: number;
  other: number;
}

export interface RunState {
  seed: string;
  recentRooms?: string[];          // kolejka map z poprzednich runów, kopia z MetaState.recentRooms na start
  defeatedBosses?: string[];       // mapy pokonanych bossów, kopia z MetaState.defeatedBosses na start
  sectorId: string;
  loadoutId: string;
  startedAtMs: number;
  elapsedS: number;                // czas symulacji w s (nie zegar ściany)
  map: SectorMap;
  currentNodeId: string | null;
  visited: string[];
  hp: number;
  energy: number;                  // ciepło broni nie jest przenoszone (broń startuje zimna)
  credits: number;
  implants: string[];              // id posiadanych implantów, bez duplikatów
  stats: {
    kills: number;
    damage: RunDamageStats;
  };
}

export interface RunSummary {
  outcome: RunOutcome;
  seed: string;
  loadoutId: string;
  elapsedS: number;
  kills: number;
  roomsCleared: number;
  layerReached: number;
  implants: string[];
  damage: RunDamageStats;
}

export interface RoomPlanner {
  planWaves(room: RoomDefinition, sector: SectorDefinition, node: MapNode, rng: Rng): WavesDefinition;
}
```

### Generator mapy (F3-02) — `src/world/sectorMap.ts`

`generateSectorMap(def: SectorDefinition, seed: string): SectorMap` waliduje dane przez zod,
używa wyłącznie `new Rng(seed).fork('map')` i zwraca serializowalny graf z id `L1N1` itd.
Nie zmienia definicji wejściowej. Gwarancje liczą węzły w domkniętym przedziale warstw;
limit elit dotyczy każdej ścieżki. Sprzeczne reguły zgłaszają błąd zamiast zwracać niepoprawną mapę.
`kuroganeSector` z `src/world/sectors.ts` to zwalidowana definicja sektora Kurogane Arms.
Scena `map-test` udostępnia tekst mapy przez komendę `map` i graf przez `query('map')`.

### Zdarzenia dopisywane do `GameEvents` (F3-01) — `src/core/events.ts`

| Zdarzenie          | Payload                                                                   | Emituje         |
| ------------------ | ------------------------------------------------------------------------- | --------------- |
| `node_selected`    | `{ nodeId: string; type: NodeType }`                                      | `RunManager`    |
| `room_entered`     | `{ nodeId: string; roomId: string; type: NodeType; layer: number }`       | `RoomScene`     |
| `room_cleared`     | `{ nodeId: string; type: NodeType; timeS: number }`                       | `RoomScene`     |
| `reward_offered`   | `{ nodeId: string; options: readonly string[] }`                          | rewards         |
| `implant_acquired` | `{ id: string; rarity: Rarity; source: 'reward' \| 'shop' \| 'upgrade' }` | `ImplantSystem` |
| `currency_changed` | `{ currency: 'credits'; amount: number; delta: number }`                  | `RunManager`    |
| `shop_purchase`    | `{ item: string; kind: 'implant' \| 'heal'; price: number }`              | shop            |
| `rest_used`        | `{ choice: 'heal' \| 'upgrade'; implant: string \| null }`                | rest            |
| `boss_spawned`     | `{ id: EntityId; name: string; maxHealth: number; phaseThresholds: number[] }`                       | `Boss`          |
| `boss_phase`       | `{ id: EntityId; phase: number; phases: number }`                         | `Boss`          |
| `boss_shield`      | `{ id: EntityId; current: number; max: number }` (0 = brak tarczy)        | `Boss`          |
| `boss_line`        | `{ id: EntityId; speaker: string; text: string }` — kwestia bossa w walce (boss5) | `Boss` |
| `boss_blink`       | `{ id: EntityId; phase: 'out' \| 'in'; point: Vec3 }` — zniknięcie i pojawienie się (boss5) | `Boss` |
| `boss_deflect`     | `{ id: EntityId; point: Vec3 }` — boss odbił ostrzem pocisk gracza (boss5) | `Boss` |
| `boss_split`       | `{ id: EntityId; echoId: EntityId; from: Vec3; to: Vec3 }` — boss rozszczepił się, połowa `echoId` pojawia się w `to` (boss6) | `Boss` |
| `boss_merge`       | `{ id: EntityId; echoId: EntityId; from: Vec3; to: Vec3 }` — połowa wraca do bossa (boss6) | `Boss` |
| `run_ended`        | `{ outcome: 'victory' \| 'death'; summary: RunSummary }`                  | `RunManager`    |

```ts
// src/core/events.ts
node_selected: { nodeId: string; type: NodeType };
room_entered: { nodeId: string; roomId: string; type: NodeType; layer: number };
room_cleared: { nodeId: string; type: NodeType; timeS: number };
reward_offered: { nodeId: string; options: readonly string[] };
implant_acquired: { id: string; rarity: Rarity; source: 'reward' | 'shop' | 'upgrade' };
currency_changed: { currency: 'credits'; amount: number; delta: number };
shop_purchase: { item: string; kind: 'implant' | 'heal'; price: number };
rest_used: { choice: 'heal' | 'upgrade'; implant: string | null };
boss_spawned: { id: EntityId; name: string; maxHealth: number; phaseThresholds: number[] };
// boss3: przewrócenie gracza, uderzenie szarży w przeszkodę i lądowanie po skoku
player_knocked: { id: EntityId; dir: Vec3; speed: number; lift: number; downS: number };
boss_wall_impact: { id: EntityId; point: Vec3 };
boss_landed: { id: EntityId; point: Vec3; radiusM: number };
boss_phase: { id: EntityId; phase: number; phases: number };
boss_shield: { id: EntityId; current: number; max: number };
boss_line: { id: EntityId; speaker: string; text: string };
boss_blink: { id: EntityId; phase: 'out' | 'in'; point: Vec3 };
boss_deflect: { id: EntityId; point: Vec3 };
boss_split: { id: EntityId; echoId: EntityId; from: Vec3; to: Vec3 };
boss_merge: { id: EntityId; echoId: EntityId; from: Vec3; to: Vec3 };
run_ended: { outcome: 'victory' | 'death'; summary: RunSummary };
```

### Zdrowie, wrogowie i synergie (rozszerzenia F3-01)

```ts
// src/combat/damage/health.ts
class Health {
  /** Ustawia bieżące zdrowie obcięte do [0, max] (jak heal/reset nie emituje zdarzeń; sceny emitują health_changed). */
  set(n: number): void;
}

// src/enemies/enemySchema.ts
// Opcjonalny koszt wroga w budżecie zagrożenia pokoju (liczba skończona > 0):
threatCost?: number;

// src/progression/synergies.ts
export const effectSchema: z.ZodType<SynergyEffect>;
export const whenSchema: z.ZodType<SynergyWhen>;
export type SynergyWhen = z.infer<typeof whenSchema>;
// W synergySchema opcjonalny próg liczby wystąpień tagów (liczba całkowita ≥ 1):
requiresCount?: Record<string, number>;
```

### Schematy zod danych F3 (F3-01)

```ts
// src/world/sectorSchema.ts
export const sectorSchema: z.ZodType<SectorDefinition>;
export type SectorDefinition = z.infer<typeof sectorSchema>;
export function loadSector(data: unknown): SectorDefinition;
// Pola wymagane: id, layers (≥ 2), nodesPerLayer { min ≥ 1, max ≥ min }, extraEdgeChance (0..1),
// typeWeights (przedziały warstw { fromLayer, toLayer, weights }), guarantees ({ type, min, fromLayer, toLayer }[]),
// limits ({ maxPerLayer, maxElitesPerPath }), expectedDurationS (Record<NodeType, number>).
// Opcjonalne sekcje: threat, rewardWeights, economy, roomPools.
// eliteGuarantee?: string — ID wroga rezerwowanego w ostatniej fali elity (domyślnie executor).

// src/world/roomSchema.ts
export const roomSchema: z.ZodType<RoomDefinition>;
export type RoomDefinition = z.infer<typeof roomSchema>;
export function loadRoom(data: unknown): RoomDefinition;
// Pola: id, name, type (NodeType), playerSpawn, blocks (jak arena.json), spawnPoints ({ x, y?, z }[]; `y` = wysokość stóp na wyższej kondygnacji, patrz niżej),
// doors ({ id, role: 'entry' | 'exit', position, size }[]), director?, maxAlive?, minSpawnDistance?,
// threatMultiplier?, bossEnemy? (F3-17, tylko type 'boss'), props? ({ kind, position }[]).
// Wymaga drzwi 'entry'; pokoje o type !== 'boss' wymagają też drzwi 'exit'.

// src/progression/implantSchema.ts
export const implantSchema: z.ZodType<ImplantDefinition>;
export type ImplantDefinition = z.infer<typeof implantSchema>;
export function loadImplant(data: unknown): ImplantDefinition;
// Pola: id, name, rarity (Rarity), tags ('#...'), modifiers (stat z STAT_IDS, type, value — bez source),
// triggers? ({ when: SynergyWhen, effects: SynergyEffect[], cooldownS? }[] — reużywa whenSchema/effectSchema),
// upgradesTo?.
```

### Strojenie i komendy debug runu (F3-01, zapowiedź F3-07/09/11)

F3-03: `src/world/rooms.ts` eksportuje `loadRoomDefinitions(data: readonly unknown[]): ReadonlyMap<string, RoomDefinition>`
oraz `roomDefinitions` (eager `import.meta.glob` z `src/data/rooms/*.json`). Loader odrzuca powtórzone id pokoi.
`loadRoom` / `roomSchema` sprawdzają także układ: podłogę na wysokości `playerSpawn.y`, granice,
kolizje punktów i osiągalność na siatce 1 m. Szczegóły: `docs/systems/rooms.md`.

Spawn na wyższej kondygnacji (F-01): `roomSpawnPointSchema` i punkt `wavesSchema` przyjmują
opcjonalne `y` (wysokość stóp). Bez `y` punkt leży na podłodze `playerSpawn.y` (zachowanie bez zmian).
Z `y` różnym od `playerSpawn.y` `validateLayout` wymaga bloku `walkable: true` (bez obrotu wokół X/Z),
którego górna powierzchnia leży na `y` i obejmuje `(x, z)`, oraz braku bloków w korpusie
`(y, y + 1,8 m]`; osiągalność takich punktów nie jest sprawdzana flood-fillem (służy do tego
`ArenaNavigation`, jak w `run1Navigation.test.ts`). `RoomScene`, `WaveDirector`,
`selectWaveSpawn` i `arenaSpawnPoints` zachowują `y` punktu (`p.y ?? playerSpawn.y`).

```ts
// src/core/tuning.ts
tuning.run = { transitionS: 0.6, fadeS: 0.35 };
```

Komendy konsoli debug (`window.__neoryder.command`, zadania F3-07, F3-09, F3-11):
- `run node <id>` — wybór węzła mapy
- `run clear` — natychmiastowe wyczyszczenie bieżącego pokoju
- `run state` — zrzut stanu `RunState`
- `run end win|lose` — zakończenie runu zwycięstwem lub porażką
- `hurt <n>` — zadanie obrażeń graczowi
- `credits <n>` — dodanie Kredytów
- `implant <id>` — nałożenie implantu

### RoomScene (F3-04)

Drzwi: `new DoorView(id, position, size, look: DoorLook, outward)` (`src/render/doorView.ts`),
`setOpen(open, instant?)`, `isOpen`, `update(dt)` w `render`, `dispose()`. Widok nie ma kolizji;
kolizję drzwi trzyma `RoomScene`. `DoorLook` to pole `doorLook` pokoju (`dressingSchema.ts`).

`src/scenes/roomScene.ts`: `new RoomScene(room: RoomDefinition, run: RunState,
waves: WavesDefinition, options?: RoomSceneOptions)` implementuje `Scene`.
Bieżący węzeł pochodzi z `run.currentNodeId` i `run.map`, ekwipunek z `run.loadoutId`.
`options.loadModels` (domyślnie true) wyłącza modele w testach;
`options.implantDefinitions?: ReadonlyMap<string, ImplantDefinition>` dostarcza definicje
implantów z F3-09. Brak definicji posiadanego implantu jest błędem przed inicjalizacją.
Modyfikatory ze źródłem `implant:<id>` trafiają na statystyki walki i ruchu.
`exportState(): Pick<RunState, 'hp' | 'energy'>` zwraca zasoby bez modyfikowania wejściowego runu.
`clear(): void` jest idempotentnym API dla komendy `run clear` hosta F3-07:
usuwa wrogów i pociski, otwiera exit i emituje `room_cleared`.
Pokój nie rejestruje komend `run`; scena `room-test` rejestruje własne `run clear`.
`room_entered` jest emitowane po gotowości świata, przed uruchomieniem fal;
`room_cleared` po ostatniej fali, najwyżej raz, z czasem symulacji pokoju.
Kontekst pokoju dostarcza host (`rng.fork('room:<nodeId>')`, wspólny EventBus).

Zagadki (typ węzła `puzzle`) usunięto 28.12.2026. Stary zapis runu z takim węzłem wczytuje
się jako `combat` (`mapNodeSchema`). `PlayerController.enableDynamicPush(massKg)` zostaje dla
popychania skrzyń; limit masy to `tuning.player.pushMassKg`.

Sklep i odpoczynek to same ekrany: `RunScene` nie wczytuje dla nich mapy.

Zestaw wrogów mapy runu: `pickEnemySector(seed, nodeId): SectorDefinition` (`src/world/sectors.ts`).
`MetaManager.addDefeatedBoss(roomId)` zapisuje bossa pokonanego w runie.

Zablokowane tryby (`src/world/lockedModes.ts`, dane `src/data/modes/locked.json`):
`isModeLocked(mode)` dla menu i `isLockedModeRequest(params)` dla adresu strony.

### Zarządca stanu runu (F3-05) — `src/world/run.ts`

```ts
export const RUN_SCREENS = ['map', 'room', 'reward', 'shop', 'rest', 'summary'] as const;
export type RunScreen = (typeof RUN_SCREENS)[number];
export type MapGenerator = (seed: string) => SectorMap;

export interface RunManagerOptions {
  generateMap?: MapGenerator;
  sector?: Pick<SectorDefinition, 'id' | 'economy'>;
  creditsPerThreat?: number;
  eliteBonusCredits?: number;
  initialHp?: number;
  initialEnergy?: number;
  now?: () => number;
}

export const runStateSchema: z.ZodType<RunState>;   // z src/world/runSchema.ts (reeksport w run.ts)

export class RunManager {
  constructor(
    bus: EventBus,
    optionsOrGenerateMap?: MapGenerator | RunManagerOptions,
    extraOptions?: RunManagerOptions,
  );
  readonly screen: RunScreen;
  readonly active: boolean;
  readonly state: Readonly<RunState>;
  readonly summary: RunSummary | null;
  readonly currentNode: MapNode | null;
  newRun(seed: string, loadoutId?: string): RunState;
  availableNodes(): readonly MapNode[];
  canSelectNode(id: string): boolean;
  selectNode(id: string): boolean;
  completeRoom(
    roomState?: { hp?: number; energy?: number },
  ): boolean;
  returnToMap(): boolean;
  completeReward(): boolean;
  leaveShop(): boolean;
  leaveRest(): boolean;
  creditKill(threatCost: number): number;
  addCredits(amount: number): boolean;
  spendCredits(amount: number): boolean;
  setHp(hp: number, maxHp?: number): boolean;
  heal(amount: number, maxHp?: number): number;
  setEnergy(energy: number, maxEnergy?: number): boolean;
  addImplant(id: string): boolean;
  upgradeImplant(fromId: string, toId: string): boolean;
  step(dt: number): void;
  finish(outcome: RunOutcome): RunSummary;
  serialize(): RunState;
  restore(state: RunState): RunState;
  dispose(): void;
}
```

### Zapis runu (F3-06) — `src/core/save.ts`

### Implanty (F3-09) — `src/progression/implants.ts`

```ts
export const IMPLANT_SOURCE_PREFIX = 'implant:';
export function implantSource(id: string): string;
export function nextRarity(rarity: Rarity): Rarity | null;
export function loadImplantDefinitions(data: readonly unknown[]): ReadonlyMap<string, ImplantDefinition>;
export const implantDefinitions: ReadonlyMap<string, ImplantDefinition>;

export class ImplantSystem {
  constructor(
    statsOrOptions: Stats | readonly Stats[] | ImplantSystemOptions,
    optionsOrHealth?: Omit<ImplantSystemOptions, 'stats'> | ImplantHealthTarget,
    bus?: EventBus,
    definitions?: ReadonlyMap<string, ImplantDefinition> | readonly ImplantDefinition[],
  );
  has(id: string): boolean;
  get(id: string): ImplantDefinition | undefined;
  ids(): string[];
  list(): ImplantDefinition[];
  tags(): string[];
  triggers(): { implantId: string; trigger: ImplantTrigger }[];
  add(id: string, source?: 'reward' | 'shop' | 'upgrade'): boolean;
  remove(id: string): boolean;
  set(ids: readonly string[], options?: ImplantSetOptions): string[];
  canUpgrade(id: string): boolean;
  upgradeTarget(id: string): ImplantDefinition | null;
  upgrade(id: string): boolean;
  clear(): void;
  reset(): void;
}
```



`SAVE_VERSION = 2`. `RunSave` rozszerzone o `run: RunState` (walidowane przez `runStateSchema` z `src/world/run.ts`).
Migracja 1→2 jest neutralna dla `MetaSave`, natomiast szkielet `RunSave` v1 (bez pola `run`) traktuje jako brak aktywnego runu (`loadRun()` zwraca `null`). Zapisy z `saveVersion > SAVE_VERSION` pozostają nietknięte (`isFuture`), a uszkodzone zapisy zwracają `null` z ostrzeżeniem.

### Render dłoni FPP

`HandRig(side: 'R' | 'L')` (`src/render/handRig.ts`) udostępnia `root: Group`,
`load(loadModels?: boolean): Promise<void>`, `setPose(from, to, t)` (nazwy póz
z walidowanych danych), `socketMatrix(name): Matrix4` względem root oraz `dispose()`.
`placeAt(itemMatrix, socket, camera?)` ustawia root jako itemMatrix × inverse(socketMatrix).
Z macierzą kamery (w układzie rodzica dłoni) wywołuje `reach(camera)`: dłoń zostaje na miejscu,
a przedramię i kość `upperarm` układają się do barku poza kadrem. `straighten()` cofa to zgięcie.
Modele i ich geometrie należą do cache; rig zwalnia tylko własne materiały i bryłę zastępczą.
`FppBlade` zawiera rig prawej dłoni i rig lewego ostrza bliźniaczego.
Po `place` metoda `supportMatrix(): Matrix4 | null` zwraca macierz świata dla
`socket_blade` lewej dłoni (tylko pojedyncze ostrze w ręku, ważna do kolejnej klatki).
`FppBlaster` zawiera prawą dłoń i udostępnia `supportMatrix(): Matrix4 | null`
w przestrzeni świata dla lewej dłoni (null przy braku węzła support).
`FppBlaster.present(visible, holstering)` wyznacza moment podmiany modelu
i chwytów. Ostatni opcjonalny argument `place` w `FppBlade` i `FppBlaster`
przyjmuje bieżący stan `FppEquip`.
`FppOffhand(bus, owner, tuning)` obsługuje lewą dłoń wolną/podpierającą,
`place(cameraMatrix, frameDt, shown, twin, supportMatrix, supportPose?, gripOpen?)` odczytuje wyłącznie
stan renderu i zdarzenie `power_used` właściciela. Bliźniacze blokują gest mocy.
`FppMotion.place(cameraMatrix, frameDt, horizontalSpeed, equip?, sightAim?)` zwraca
macierz kamery z ruchem dobycia i kołysaniem. `FppViewModel` krokowany raz na render
przekazuje tę samą macierz przedmiotom i dłoniom. `FppEquip` odczytuje stan zamiany,
nie zapisuje nic do symulacji ani replay. Opcjonalne `FppViewModelOptions.audio`
przyjmuje `Pick<AudioSystem, 'play'>` z kontekstu sceny do udźwiękowienia zapłonu
i pierwszego dobycia. Zmiany broni nadal korzystają z reguł zdarzeń audio.
Sceny testowe z debugiem przekazują `equipPreview: true`, aby odczytać z URL
`equipT` (0–1) i zatrzymać dobycie w wybranej klatce.

### Host runu (F3-07)

`src/scenes/run.ts`: `RunScene` implementuje `Scene`, rejestr `?scene=run`.
Opcje konstruktora: `params?: URLSearchParams`, `screens?: RunScreens`,
`save?: RunSavePort`, `planner?: RoomPlanner`, `sector?: SectorDefinition`,
`rooms?: ReadonlyMap<string, RoomDefinition>`, `createRoom?: RunRoomFactory`,
`implantDefinitions?: ReadonlyMap<string, ImplantDefinition>`.
`RunRoom` to `Scene` z `clear()` i `exportState(): Pick<RunState, 'hp' | 'energy'>`.
Fabryka dostaje definicję pokoju, kopię RunState i WavesDefinition.
`RunScreens` (`src/ui/runScreens.ts`) udostępnia `show(view, actions)`, `hide()`,
`dispose()`; view zawiera ekran, kopię stanu, dostępne węzły, podsumowanie i stan ładowania.
Akcje: `selectNode(id)`, `next()`, `menu()`. `RunSavePort` udostępnia asynchroniczne
`loadRun(): Promise<RunState | null>`, `saveRun(state, ended?): Promise<void>`, `clearRun(): Promise<void>`
oraz opcjonalne `loadEnded(): Promise<RunEnded | null>` i `loadSaved(): Promise<{ run, ended? } | null>` (oba z jednego odczytu). `RunSave.ended?: RunEnded` (`{ runId, summary }`,
`src/core/save.ts`) oznacza zakończony, nierozliczony run; pole jest opcjonalne, więc zapisy bez niego
wczytują się jak dotąd (bez zmiany `SAVE_VERSION`). `continue=1` z `ended` pokazuje podsumowanie i rozlicza
run zamiast go wznawiać; `RunManager.restoreEnded(state, summary)` odtwarza ekran `summary` bez `run_ended`.
Podsumowanie: `RunScreenView.rewardError?: 'save' | 'apply' | null`, `rewardPending?`, `rewardAlreadySaved?`,
`leaving?`; akcje `retrySave?()` (błąd zapisu) i `abandonReward?()` (błąd naliczenia, z potwierdzeniem).
Rozliczenie czyta meta przez `loadMetaManagerStrict(store)` (`src/progression/metaSave.ts`): brak zapisu = stan
startowy, zapis nieczytelny = wyjątek (opcjonalne `SaveStore.loadMetaStrict()`); `loadMetaManager` bez zmian.
Nowy run z nierozliczonym runem w zapisie najpierw go rozlicza, a przy błędzie zostaje na jego podsumowaniu.
`RunSceneOptions.navigate?(url)`: wyjście z podsumowania czeka na kolejkę zapisów; `continue=1` bez zapisu
wraca do menu. `tuning.run.rewardSaveTimeoutS`: po tym czasie wiszące rozliczenie można ponowić.
Domyślny port opakowuje IndexedDB SaveStore v2 przez `createRunSavePort(store?)` z `src/ui/runSave.ts`. Operacje zapisu są kolejkowane.
`RunScene.whenReady()` czeka na ładowanie pokoju i kolejkę zapisu (przydatne w testach).
Query: `screen`, `runState`, `map`, `room` (id układu lub null), `runLog`,
`loading`, `runError`, `saveError`, `savePending`; pozostałe zapytania są delegowane do pokoju.
Przejścia po `room_cleared` / `run_ended` następują po zakończeniu stosu zdarzenia,
bez zwalniania świata podczas kroku symulacji.
W oczekiwaniu na gracza `RunScene.query('screen')` zwraca `room`. `query('continueReady')`
w runie i na arenie zwraca true, kiedy nowe `pressed.has('power2')` może otworzyć kolejny ekran.
`RunRoom.reserveContinue?()` rezerwuje drugi slot mocy na wyjście, a `interactionBusy?: boolean`
oznacza pierwszeństwo interakcji lokalnej w bieżącym kroku.
`RoomSceneOptions.hostedDeath` włącza upadek, gdy host obsługuje podsumowanie lub odrodzenie.
`RoomScene.stepDeath(dt)` przesuwa samą animację przy zatrzymanym świecie, a `falling`
informuje o trwającej blokadzie. `Hud.showDeath(cause?)` otwiera dialog powtórki areny.
`AudioSystem.setMuffled(active)` przytłumia szynę efektów na czas upadku i przywraca ją po nim.

## Wspólny widok FPP

Sceny z kontrolerem gracza mogą dołączyć do świata `FppLegs` z
`src/render/fppLegs.ts`. Widok przyjmuje poprzedni i bieżący `PlayerState`,
`alpha` i czas klatki. Scena ukrywa go na czas odłączenia kamery od gracza
i wywołuje `dispose()` przy wyjściu. Pozycję stóp wyznacza środek i wysokość
kapsuły. Model korzysta z istniejącego kontraktu `PlayerController.getState()`.

`FppViewModel` (`src/render/fppViewModel.ts`) posiada ostrze, broń, wolną dłoń
i ruch rąk. Konstruktor przyjmuje bus, właściciela i opcje definicji ostrza,
modeli broni oraz tuningu. `load(loadModels)`, `root`,
`setBladeDefinition(def)` i `dispose()` obsługują cykl życia.
`inspect(): void` uruchamia oglądanie aktualnie pokazywanego przedmiotu. `place()`
odmierza czas animacji w klatkach renderu i stosuje wspólną transformację obu dłoni i broni.
`place(cameraMatrix, frameDt, { blade?, held, horizontalSpeed, visible?, aim? })`
jest wywoływane raz na klatkę; `held` przyjmuje `HeldItemView` albo stałe
`blade`/`gun` dla scen testowych. `blade` to `BladeView` wymagany przy ostrzu.
`aim` to wygładzona wartość ADS 0–1. Widok broni wyrównuje linię przyrządów
do osi kamery. `adsEye()` zwraca aktywne położenie kamery w układzie korzenia
broni. `setAdsEye([x, y, z] | null)` ustawia lub kasuje odchylenie debug dla
załadowanej broni i jej aktualnego celownika, zwraca informację o powodzeniu.
Pola `ironSight` w definicji broni (`rear`, `front`, opcjonalne `eyeReliefM`
i podstawy dodawanych przyrządów) są w metrach w układzie GLB, z przodem w −Z.
`visual.sight` modułu optycznego określa `target` i `rearZ` w lokalnych osiach
geometrii modułu oraz `eyeReliefM` w metrach po dopasowaniu do broni.
Getter `beamOrigin` zwraca pozycję świata root broni, jak dotychczas w Arenie.
Moduł zachowuje kolejność: ruch, ostrze, widoczność, broń, wolna dłoń.

### Nagrody i ekonomia (F3-10/11)

`SynergySystem.setImplantTriggers(ImplantSystem.triggers())` aktualizuje wyzwalacze
wykonywane wspólnym mechanizmem efektów i odnowień. `setTags` zachowuje krotność.
`offerReward(state, type, rng, sector, definitions, bus?)` zwraca id ofert;
`stockShop` zwraca implanty z cenami. `RunEconomy` łączy te moduły z RunManager:
`offerReward`, `stockShop`, `chooseReward`, `buy`, `rest`, `upgradeOptions`, `maxHealth`.
Oferty są przechowywane do opuszczenia węzła; zakup i odpoczynek weryfikują ekran.

### Menu i mapa (F3-13)

`src/ui/mainMenu.ts`: `MainMenu({ root, save?, navigate?, params? })`,
`ready: Promise<void>` (odczyt dostępności kontynuacji), `dispose()`.
Menu używa SaveStore; przejścia prowadzą przez URL.
`src/ui/mapScreen.ts`: `MapScreen(parent)`, `show(state, onSelect)`, `hide()`,
`dispose()`. Dostępność wynika wyłącznie z `currentNodeId.next` (na starcie
pierwsza warstwa). UI przekazuje id do istniejącej akcji RunScene; nie zmienia stanu.
`createRunSavePort(store?: SaveStore): RunSavePort` opakowuje pełny RunState
w `{ saveVersion: SAVE_VERSION, seed, startedAt: startedAtMs, run }`.
Po udanym zapisie mapy RunScene zastępuje URL przez `continue=1`, aby
odświeżenie strony wznawiało zapis; seed/loadout zostają usunięte z URL.


## Motywy i miejska oprawa renderu (Neon Noir)

- `Theme` / `themeSchema` (`src/render/themeSchema.ts`): `{ id, render, rain }`.
  `render` zawiera walidowany komplet parametrów oprawy `tuning.render`;
  `rain: { enabled, density, speed, windX, color, opacity }` jest wyłącznie danymi.
- `themeDefinitions`, `loadThemeDefinitions(data)`, `resolveTheme(id?, search?)`
  (`src/render/themes.ts`): eager JSON, domyślnie `white`, URL `theme` ma pierwszeństwo.
  Nieznany id zgłasza ostrzeżenie i wybiera `white`.
- `applyTheme(theme): () => void` ustawia `tuning.render`; zwrócone idempotentne
  zamknięcie przywraca poprzednie wartości. Scena posiada to zamknięcie do dispose.
- Pokoje i arena przepuszczają `dressingFields`; `block.material` jest opcjonalnym
  `blockMaterialSchema`. `theme` dopuszcza camelCase, wymagany przez `neonStreet`.
  `city_*` wskazuje `/assets/models/city/<model>.glb`; `decor` używa tej samej bazy,
  bez kolizji. Brak modelu zostawia blok lub pomija dekorację z ostrzeżeniem raz na plik.
- Rejestr materiałów obsługuje `concrete`, `asphalt`, `metal`, `facade`, `trim`,
  `glass`, `cable`, `paint`, `lacquer`, `rust`, `corrugated`, `plastic`, `hivis`,
  `rubber`, `wood`, `fabric`, `machine`, `paving`, `plaster`, `hazard`
  (`urbanKinds` w `src/render/urbanMaterials.ts`, wygląd w `urbanLooks`),
  `neon_amber|green|violet|blue|white`, `light_white`.
  Nazwa glTF to `mat_<kind>`. Nadruki UV `mat_label_<x>` / `mat_screen_<x>`
  zwraca `printMaterial(name)` (`src/render/propPrints.ts`; `isPrintMaterialName`
  sprawdza nazwę), tekstury ładuje `assetTexture(folder, id)`
  (`src/render/surfaceTextures.ts`; foldery `surfaces`, `labels`, `screens`).
  `glass_clear` (`mat_glass_clear`; przezroczyste szkło, `opacity` z `arenaMaterials.json`,
  `depthWrite: false`, poświata Fresnela jak `glass`) oraz wykończenia galerii
  `mall_stone_floor`, `mall_terrazzo_inlay`, `mall_acoustic_ceiling` (`mallKinds`);
  `light_panel` (`mat_light_panel`, także w `BLOCK_MATERIALS`) to ciepła biel
  emisyjna jak `light_white`, synchronizowana z zasilaniem, ale bez `userData.bloom`.
  Jej płaski wpis w `arenaMaterials.json` rejestruje także powierzchnię dla `mapAudit`.
  `portLooks` ma opcjonalne `opacity` < 1 włączające `transparent`.
  Prefiks modeli `mall_` jest w `CITY_MODEL_PREFIXES` (`src/render/cityModels.ts`), podobnie
  `lab_` oraz `off_` (wykończenia biurowca `off_carpet_tile`, `off_polished_granite`,
  `off_wood_slat_wall` w `arenaMaterials.json`, `urbanMaterials.ts`, `surfaceTextures.ts`
  i `BLOCK_MATERIALS`).
  `BLOCK_MATERIALS` (`src/world/dressingSchema.ts`, pole `block.material`)
  dopuszcza: `world`, `concrete`, `asphalt`, `metal`, `facade`, `trim`, `glass`,
  `paving`, `plaster`, `corrugated`, `rust`, `hazard`. Parametry motywu:
  `cityBumpStrength`, `cityHazardPeriod` (patrz `docs/systems/render.md`).
  `userData.wetness` materiału oznacza odbicia
  (asphalt 1, paving 0.45, concrete 0.22, plaster 0.1), `userData.bloomMaterial` opcjonalnie dostarcza
  materiał samej emisji dla maski bloomu i odbić (okna fasad).
- `SceneAtmosphere(three, themeId, seed, floorY, panoramaExclusion?)` nakłada motyw, ustawia
  `three.userData.reflectionFloorY`, posiada panoramę i przywraca stan w dispose.
  Opcjonalny `panoramaExclusion` (`Box3` w przestrzeni świata) wyklucza bryły
  panoramy przecinające obszar poziomu liniowego.
  Parametr `panoramaDropM` obniża bazę panoramy względem `floorY`. Po osiągnięciu
  `tuning.horizon.elevated.minDropM` obniża również grunt zewnętrzny i włącza
  sąsiednie wieże oraz tory przelotu względem obwiedni fasad.
  `sync(dt)` odświeża oprawę; wyłącznie render, bez zmian symulacji.
- Pola `signs/lights/decals/ambientFx` pozostają danymi dla integratora.

## Kontrakty F4 (zatwierdzone 2026-11-15, ADR 0007)

Architektura i decyzje: `docs/adr/0007-meta-progres-f4.md`. Zadania: `docs/issues/F4/README.md`. Zadanie 01 dostarcza wyłącznie typy, zdarzenia, schematy, dane startowe i zapis v3; logikę zakupów, nagród i talentów dopisują zadania 02–05.

### Typy meta — `src/core/metaTypes.ts`

```ts
export const TREE_IDS = ['blade', 'resonance', 'gunner', 'hybrid'] as const;
export type TreeId = (typeof TREE_IDS)[number];
export const HUB_STATION_IDS = ['talents', 'workshop', 'missions', 'arena'] as const;
export type HubStationId = (typeof HUB_STATION_IDS)[number];

interface LoadoutChoice { blade: string; weapons: string[]; powers: string[]; modules: Record<string, string[]> }
interface RunRewards { xp: number; data: number }
interface MetaRunRecord {
  runId: string;          // `${seed}:${startedAtMs}`
  outcome: RunOutcome;
  elapsedS: number;
  layerReached: number;
  threatLevel: number;
  rewards: RunRewards;
}
interface MetaState {
  xp: number; data: number; /* NOX */
  talents: string[];      // kupione perki
  unlocks: string[];      // 'weapon:<id>' | 'power:<id>' | 'blade:<id>' | 'slot:<weapon2|weapon3|power2>'
  loadout: LoadoutChoice;
  threat: { max: number; selected: number };
  stats: { runs: number; victories: number; deaths: number; kills: number; bestVictoryS: number | null };
  lastRuns: MetaRunRecord[];   // najnowsze pierwsze, najwyżej MAX_LAST_RUNS = 10
  appliedRunIds: string[];     // idempotencja nagród, najwyżej MAX_APPLIED_RUN_IDS = 20
}
interface DefinitionPatch {
  target: `weapon:${string}` | `power:${string}` | `blade:${string}`;
  op: 'set' | 'add' | 'mul' | 'append';
  path: string;          // np. 'jumps', 'combo.2.knockback', 'statuses'
  value: unknown;        // liczba skończona dla add/mul; dowolny JSON dla set
}
// TalentTree, TalentPath, TalentNode, TalentPlace: src/progression/talentSchema.ts
```

### Schematy zod i dane — `src/progression/`, `src/data/meta/`

| Plik | Eksport | Dane |
| --- | --- | --- |
| `progressionSchema.ts` | `progressionSchema`, `loadProgression(data)`, `progression`, `createStarterMetaState(starter?)`, `rewardRulesSchema`, `RewardRules` | `src/data/meta/progression.json`: `starter` (bez historii: xp 0, data, talents, unlocks, loadout, threat), `levels.xpToNext` (długość = limit poziomu − 1; 29 progów dla limitu 30), `rewards` (`xpPerRoom`, `xpPerElite`, `xpVictory`, `dataPerRoom`, `dataPerElite`, `dataPerKill`, `dataVictory`) |
| `unlocksSchema.ts` | `unlocksSchema`, `unlockIdSchema`, `loadUnlockDefinitions(data)`, `unlockDefinitions` (`Map` po id) | `src/data/meta/unlocks.json`: tablica `{ id, cost: { data }, minLevel? }` |
| `threatSchema.ts` | `threatSchema`, `loadThreatLevels(data)`, `threatLevels` | `src/data/meta/threat.json`: tablica poziomów 0–10 `{ level, name, enemyHealth, enemyDamage, budgetMult, rewardMult, victoryData }` |
| `talentSchema.ts` | `talentTreeSchema`, `talentNodeSchema`, `loadTalentTrees(data[])`, `talentTrees`, `talentIndex`, `perkParams(id)`, `PERK_PARAMS`, `TALENT_PERKS` | `src/data/talents/*.json` |
| `patchSchema.ts` | `definitionPatchSchema`, `loadDefinitionPatch` | — |
| `metaStateSchema.ts` | `metaStateSchema` (strukturalna walidacja zapisu) | — |

- `unlockIdSchema` wymaga formatu `weapon:<id>`, `power:<id>`, `blade:<id>` (id istnieje w `weaponDefinitions` / `powerDefinitions` / `bladeDefinitions`) albo `slot:power2` (dawne `slot:weapon2|weapon3` zostają tylko w starych zapisach, `LEGACY_SLOT_UNLOCKS`); `unlocksSchema` odrzuca duplikaty, koszt bez `data` oraz wartości ujemne.
- `threatSchema`: poziomy kolejne od 0 bez luk; poziom 0 jest neutralny (`enemyHealth` 0, `enemyDamage` 0, `budgetMult` 1, `rewardMult` 1). `enemyHealth` i `enemyDamage` to ułamki (0.1 = +10%).
- `talentTreeSchema`: 3 ścieżki po 5 perków, `cost` 1–3, `params` zgodne co do nazw z `PERK_PARAMS`, `{parametr}` w opisie i `effects.modifiers[].param` muszą istnieć. `loadTalentTrees` sprawdza unikalność zakładek, ścieżek i perków w całym komplecie.
- `definitionPatchSchema`: `op` ∈ `set | add | mul`, `target` z prefiksem `weapon:` / `power:` / `blade:`, `add` i `mul` tylko z liczbą skończoną.
- `starter` w `progression.json` zawiera wyłącznie istniejące odblokowania, a ekwipunek startowy tylko z nich. `createStarterMetaState()` składa pełny `MetaState` (zerowe `stats`, puste `lastRuns` i `appliedRunIds`).

### `RunState` i `RunSummary` (rozszerzenie `src/core/runTypes.ts`)

```ts
interface RunState {
  // ...pola F3...
  loadout: Loadout;      // pełna kopia ekwipunku z chwili startu runu (typ z src/progression/loadout.ts)
  talents: string[];     // id talentów zamrożone na start, bez duplikatów
  threatLevel: number;   // zamrożony na start; 0 = F3
}
interface RunSummary {
  // ...pola F3...
  elitesCleared: number; // ukończone węzły typu elite
  bonusData?: number;    // NOX bez mnożnika zagrożenia (fale trybu swobodnego, endlessWaveData)
  threatLevel: number;
}
```

`RunManager.newRun(seed, loadoutId = 'classic', options?: NewRunOptions)` (`NewRunOptions`: `loadout?`, `talents?`, `threatLevel?`) bez opcji wypełnia `loadout` kopią presetu `loadoutDefinitions.get(loadoutId)` (nieznany preset = błąd), `talents: []`, `threatLevel: 0`. `RoomScene` czyta ekwipunek z `run.loadout` (i sprawdza istnienie ostrza, broni i mocy); `loadoutId` zostaje etykietą do podsumowania. `elitesCleared` liczy ukończone węzły `elite` ze zbioru węzłów ukończonych (spójnie z `roomsCleared`).

### Zdarzenia dopisywane do `GameEvents` (F4-01) — `src/core/events.ts`

```ts
meta_rewards: { runId: string; rewards: RunRewards; levelBefore: number; levelAfter: number };
level_up: { level: number };
talents_changed: { talents: readonly string[] };
unlock_purchased: { id: string };
loadout_changed: { loadout: LoadoutChoice };
threat_selected: { level: number };
hub_station_opened: { station: HubStationId };
hideout_upgraded: { facility: string; tier: number; level: number }; // MetaManager.buyHideoutUpgrade
hideout_income: { total: number };                                   // MetaManager.collectHideout, NOX dopisane do meta
hub_chatter_line: { conversation: string; npc: string; text: string; point?: Vec3 | null };
hub_chatter_stopped: Record<string, never>;
hub_npc_talk: { npc: string; text: string; point?: Vec3 | null };
```

Emitują: `MetaManager` (zdarzenia meta), scena kryjówki (`hub_station_opened`, `hub_npc_talk` przy rozmowie E, `hub_chatter_stopped` przy jej końcu) i `HubChatter`
(`hub_chatter_line` z pozycją mówcy, `hub_chatter_stopped` przy przerwaniu). Kwestie są tylko tekstowe.

### Naszywki Iskry — osiągnięcia (S4b-01)

Opis systemu: `docs/systems/achievements.md`.

```ts
// src/core/metaTypes.ts
interface AchievementsState { unlocked: string[]; counters: Record<string, number> }
interface MetaState { /* ...pola F4... */ achievements: AchievementsState }

// src/core/runTypes.ts
interface RunAchievementProgress { counters: Record<string, number>; flags: string[] }
interface RunSummary { /* ... */ achievements?: RunAchievementProgress }

// src/progression/achievementsSchema.ts
achievementDefinitions: ReadonlyMap<string, AchievementDefinition>;  // z src/data/meta/achievements.json
loadAchievements(data: unknown): AchievementDefinition[];

// src/progression/achievementTracker.ts
class AchievementTracker {
  constructor(bus: EventBus, options: { base: AchievementsState; clock: () => number; active?: () => boolean });
  get tracked(): RunAchievementProgress;                 // przyrosty ze zdarzeń (do RunSummary.achievements)
  restore(progress?: RunAchievementProgress): void;      // z RunState.achievementProgress przy continue=1
  setBase(base: AchievementsState): void;                // po rozliczeniu zostawionego runu
  dispose(): void;
}

// src/progression/meta.ts
interface ApplyRunResult { /* ... */ achievements: { id: string; reward: { data: number; cores: number } }[] }
MetaManager.hasAchievement(id: string): boolean;
MetaManager.debugGrantAchievement(id: string): void;     // bez nagrody, konsola debug
// isWorkshopOffer(id, unlocks) filtruje ofertę i zakup. Rdzenie ostrza wymagają
// odblokowanego, widocznego ostrza przyjmującego ulepszenia.
// UnlockDefinition.requiresAchievement?: string — buyUnlock rzuca „Wymagana naszywka: <tytuł>.”
```

`RunState.achievementProgress?` (opcjonalne) trzyma przyrosty trackera w zapisie runu. `conquest_captured` ma teraz `owner: 'player' | 'enemy' | 'neutral'` i `owners` (migawka A/B/C); `conquestUi` ignoruje `neutral`. Zdarzenia: `achievement_earned: { id: string }` (tracker w trakcie runu, komunikat w HUD) i `achievement_unlocked: { id: string }` (`MetaManager`: rozliczenie runu, zakup, debug). Komenda debug `achievement grant <id>`, zapytania `query('achievements' | 'runAchievements')`. Zapis: `SAVE_VERSION = 5` (migracja meta 4→5: puste osiągnięcia).

### Kryjówka — `src/ui/hubScreens.ts`, `src/world/hubSchema.ts`, `src/world/hubStations.ts` (F4-07)

Szczegóły: `docs/systems/hub.md`.

Stacja `mentor` (`HUB_STATION_IDS`): `createMentorPanel: HubPanelFactory` (`src/ui/hub/mentorPanel.ts`), stan bez DOM w `mentorState.ts`
(`spellTile`, `spellLevels`, `levelOffer`, `slotAction`, `slotLoadout`).
`src/world/hubMentor.ts`: `mentorStage(level)`, `mentorMemories(level)`, `memoryHeard(level, text)`, `applyMentorTexts(texts, level, heard)`,
`mentorComment(moment, level, pick)`. `src/world/hubRespect.ts`: `respectTier(level)`, `respectLine(npc, tier)`, `respectGreets(tier)`,
`applyRespectTexts(texts, npcs, level, records)`. Liczniki w `MetaState.hubRecords`: `mentor`, `respect`, `respect:<npcId>`.
`HubMentorView.create(layout, spells, rng, tuning.hub)`: `setLevels(levels)`, `pulse()`, `update(dt, player, calm)`; `null` bez izby w układzie.
Parametry URL: `?scene=hub&at=<stacja>` stawia gracza przy stacji; `?scene=spell-test&trial=1&spell=<id>&level=<1–3>` to próba dla gracza.

NPC: `HubNpcDef.scale?` (0,55–1,15, domyślnie 1) oraz `route?`:
`{ points: {x,z}[]; mode?: 'loop'|'pingpong'; speedMS?; pauseS?; moveAnimation?; pauseAnimation? }`.
Początek trasy musi równać się `position`; trasy nie dotyczą siedzących NPC.
Punkt trasy przyjmuje `stop?: { pauseS; animation?; yawDeg? }` (postój z czynnością). `look.girth?` (0,85–1,25) to tęgość sylwetki.
`src/world/hubNpcs.ts`: `createNpcRouteState(npc)` i `stepNpcRoute(state, route, dt, ctx)`
mutują wyłącznie serializowalny stan; kontekst zawiera gracza, aktywność rozmowy i `tuning.hub`.
`NpcRuntime` przechowuje bieżącą/poprzednią pozycję i kierunek; `step(dt, player, talking)`
jest jedynym miejscem ruchu. `HubNpcs.render(alpha, dt, camera, speaker)` interpoluje widok,
przełącza klipy z crossfade i ogranicza aktualizacje odległych mixerów.
`NpcRuntime.activity` to opcjonalna czynność z `src/data/hub/npcActivities.json` dobrana po id i pozie.
`HubNpcs` wypieka ją na szkielecie przy ładowaniu i zastępuje nią bazowy klip do czasu rozmowy.
`NpcRuntime` przekazuje też `previousNod` i `nod` (waga skinienia 0–1) oraz
`previousTravelM` i `travelM` (droga po podłodze od startu w metrach) do interpolacji widoku.
`query('hubNpcHeads')` zwraca też `activity` (id odtwarzanej czynności lub null) i `nod`.
`npcRadius`, `npcHeight`, `npcFocusBox` i `npcRootPosition` uwzględniają skalę;
`npcFocusBox` przyjmuje opcjonalnie bieżącą pozycję NPC.

`NpcTexts.conversations?`: `{ id; npcs: string[]; radiusM?; lines: {npc; text}[] }[]`.
`loadNpcTexts(data, npcs?)` sprawdza schemat i przy przekazanym układzie także id uczestników.
`conversations[].until` i `npcs[].campaignLines[].until?`: element znika po ukończeniu misji `until`.

### Kryjówka: stan osobowy ruchu i tłum

- `movementHeadcount({ playerLevel, hideoutLevel, missions }, rules?): number` i `movementStage(headcount, rules?): number`
  (`src/world/hubMovement.ts`, dane `src/data/hub/movement.json`).
- `applyHubExpansion(layout, hideout, headcount?)` (domyślnie liczony z postępu): warunek elementu `when.strength` (liczba całkowita > 0) to najmniejszy stan osobowy,
  a `{people}` w `neonTexts` zamienia się na jego wartość.
- `new HubCrowd(def, headcount, rng, tuning.hub)` (`src/world/hubCrowd.ts`): `step(dt, player, feet, others)`, `nearest(...)`,
  `say(person, stage, seconds)`; stan bez Three.js. Schematy: `hubCrowdSchema`, `hubCrowdTextsSchema`.
- `rooms[].links?: { room, door }[]`: dodatkowe drzwi między pomieszczeniami; `hubHallVisible(rooms, here, visible)`.
- `rooms[].inner?: { x0, x1, z0, z1 }`: drugi próg za drzwiami; pomieszczenie w głębi musi być widoczne przez oba.
- `query('hubCrowd')`: `{ headcount, people, visible }`.

### Kryjówka: rozbudowa, straż, łóżka

Kolejność nakładek w `HubScene`: `applyHubExpansion(layout, hideout)` → `applyHubCampaign` → `applyHubShift`; teksty w tej samej
kolejności, `applyExpansionTexts(texts, layout, level = 1)` (`src/world/hubExpansion.ts`) dokłada mieszkańców skrzydła obecnych w układzie
i kwestie `levelLines: { npc; level; lines }[]`: każdemu mieszkańcowi wpis z najwyższego osiągniętego poziomu.

- `HubNpcDef.rifle?: HubRifleId` (`HUB_RIFLES` w `hubSchema.ts`): karabin w dłoniach; wyklucza `seat`, `lying`, `bedRest` i `typing`.
  Element rozbudowy może podmienić broń polem `gear: Record<npcId, HubRifleId>` (tylko temu, kto już ma karabin).
- `HubRifle` (`src/scenes/hubRifle.ts`) to nakładka renderu na animację NPC: bez wpływu na symulację i kolizje.
- `open.shift: Record<id, Vec3>` w `expansion.json`: o ile po pierwszym zakupie przesuwa się rekwizyt (`props`), miejsce sprawy
  (`favors.spots`) albo ślad (`favors.traces`, klucz = id sprawy), gdy brama odjeżdża na koniec skrzydła. Nieznane id przerywa ładowanie.
- `new HubArrival(context, texts, npcs, spawn, floorM = Infinity)`: wita najbliższy z piętra gracza (`floorM` = `chatterFloorM`).
- `hubStock(level): { water; food; ammo; parts; days }` (0–1 i liczba dni) zasila ekran `mode: 'stock'` w `HubExpansionView`.
- `expansionNpcIds: ReadonlySet<string>`: mieszkańcy, którzy istnieją tylko po rozbudowie (ich wpisy w `events.pl.json` są poprawne bez nich w układzie).
- Zdarzenia komentowane `HUB_EVENT_KINDS` mają też `built` (nowa sala) i `guard` (strażnik mijany pierwszy raz).
- `HubPropDef.wake?: { position: Vec3; yawDeg }` (tylko `bed`): `?wake=<id>` stawia gracza przy łóżku po drzemce.
`src/world/hubChatter.ts`: `HubChatter.step(dt, player, blocked)` wybiera rozmowę słyszaną najrzadziej, przy remisie tę z `until`,
potem najbliższą, w promieniu od środka bieżących pozycji uczestników, obsługuje kwestie, przerwy i odnowienie.
Rozmowa startuje, gdy uczestnicy są najwyżej `tuning.hub.chatterSpreadM` od siebie; `holds(npcId)` mówi, że NPC ma przystać.
`interrupt()` przerywa bez odnowienia; `force(id)` pomija odległość i odnowienie do końca rozmowy.
`line` to `{ conversation, npc, text } | null`; nowe kwestie emitują `hub_chatter_line`.
`HubChatterUi.update(line)` aktualizuje DOM tylko przy zmianie kwestii, wyłącznie z renderu sceny.
Komenda `hub chatter <id>` wymusza rozmowę; `query('hubChatter')` zwraca `line`,
`query('npcs')` zawiera bieżące pozycje i yaw także chodzących postaci.

```ts
interface HubScreenActions {
  close(): void;
  openArena?(): void;  // tylko 'arena'
  openRange?(): void;  // tylko 'arena'; brak akcji ukrywa przycisk Strzelnica
}
interface HubScreens {  // wstrzykiwane do HubScene (opcja `screens`)
  show(station: HubStationId, actions: HubScreenActions): void;
  hide(): void;
  refresh?(): void;  // odświeża otwarty panel po zdarzeniu meta
  dispose(): void;
}
// HtmlHubScreens(parent, { panels?: Partial<Record<HubStationId, HubPanelFactory>>, host?: { manager, save, navigate } })
// montuje panel (src/ui/hub/hubPanel.ts) stacji z rejestru; HubScene opcje: metaStore?, panels?, metaBar?.
// Stacja `equipment` otwiera panel „Ekwipunek” (createGearPanel). Nowa stacja dodaje
// `HubPanelFactory` pod swoim id w DEFAULT_PANELS (src/scenes/hub.ts); bez fabryki widać opis z meta.pl.json.
// HubLayout.playerSpawnYawDeg?: kierunek patrzenia na starcie (0 = −Z, −90 = +X).
// Pasek meta: createMetaBar(manager, bus) w src/ui/hub/metaBar.ts. Tablica misji: createMissionsPanel w src/ui/hub/missionsPanel.ts.
class HubStations {  // czysta logika stref, bez DOM
  constructor(zones: readonly HubZone[], bus: EventBus, exitMarginM: number);
  readonly opened: HubStationId | null;
  update(x: number, z: number): HubStationId | null;  // wejście w promień otwiera (hub_station_opened)
  open(id: HubStationId): boolean;
  close(): HubStationId | null;  // blokuje ponowne otwarcie do wyjścia poza promień + margines
}
```

`CityLightDef.visibleFrom?: { x0; x1; z0; z1; y0?; y1? }` — światło kandyduje do puli tylko wtedy, gdy kamera stoi w tym prostokącie
(sale obok siebie nie zabierają sobie lamp). Bez pola działa jak dotąd.
`CityLightDef.frontOnly?: boolean` — światło wnęki przy korytarzu: odpada z puli, gdy leży dalej niż `tuning.city.lightBehindM` za kamerą.

`loadHubLayout(data): HubLayout` — układ w formacie pokoju (`playerSpawn`, `blocks` z polem `interactive`, pola oprawy z `dressingSchema`) plus `stations`, `panels` (`tiles` | `screen` | `poster`, okładziny `tiles` przyjmują opcjonalne `roughness` od 0 do 1), `npcs` (`{ id, position, rotationDeg, animation?, accent }`) i `fires`. `HubScene` rejestruje komendy debug `hub open <stacja>`, `hub close`, `hub look <stacja|npc>`, `hub talk <npc>`, `hub tp <x> <z> [yawDeg] [pitchDeg] [y]` i zapytania `query('hubNpcHeads' | 'hubStation' | 'hubFocus' | 'hubNpc' | 'hubTalk' | 'playerPos' | 'stations' | 'npcs')`. Teksty rozmów NPC: `src/data/hub/npcs.pl.json` (`loadNpcTexts`, `src/world/hubNpcs.ts`); `selectHubTarget` (`src/world/hubStations.ts`) wybiera stację albo NPC promieniem z oka; liczby NPC w `tuning.hub` (`npcLineS`, `npcTurnRangeM`, `npcTurnSpeedRadS`, `npcHeadMaxRad`, `npcStandBodyMaxRad`, `npcSeatedBodyMaxRad`).

### Zapis v3 — `src/core/save.ts`

`SAVE_VERSION = 3`. `MetaSave` dostaje pole `meta: MetaState` (walidowane `metaStateSchema`). Meta i run mają osobne tablice migracji:

- **Meta 2→3:** brak `meta` → `createStarterMetaState()` (gracz z F3 zaczyna od stanu startowego z danych).
- **Run 2→3:** `run.loadout` = kopia presetu `loadoutDefinitions.get(run.loadoutId)`, `talents: []`, `threatLevel: 0`. Nieznany preset = zapis runu nieczytelny (`loadRun()` zwraca `null` z ostrzeżeniem). `run: null` z migracji 1→2 nadal oznacza brak runu (bez ostrzeżenia).
- Zapis z nowszej wersji pozostaje nietknięty, uszkodzony daje `null` z ostrzeżeniem (jak dotąd, obie implementacje: pamięć i IndexedDB).

### Łatki definicji i ResolvedLoadout (F4-03) — `src/progression/patches.ts`

Format łatki, ścieżki i reguły: `docs/systems/patches.md`. Łatki podają poziomy spelli i moduły broni; talenty ich nie używają.

```ts
interface ResolvedLoadout {
  loadout: Loadout;
  blade: BladeDefinition;
  weapons: WeaponDefinition[]; // w kolejności loadout.weapons
  powers: PowerDefinition[];   // w kolejności loadout.powers
}

// Działa na structuredClone definicji, nigdy nie mutuje wejścia; bez łatek zwraca tę samą definicję.
// Po każdej łatce wynik przechodzi przez `schema`. Błąd: `${label}: łatka ${target} ${op} ${path}: ...`.
function applyPatches<T extends object>(
  definition: T,
  schema: z.ZodType<T>,
  patches: readonly DefinitionPatch[],
  label: string,
): T;

// Definicje z globalnych map + łatki w kolejności tablicy; łatki na przedmioty spoza
// ekwipunku są pomijane; nieznany prefiks celu (inny niż weapon:/power:/blade:) = błąd.
function resolveLoadout(loadout: Loadout, patches: readonly DefinitionPatch[]): ResolvedLoadout;
```

Powiązane zmiany:

- `src/combat/powers/registry.ts`: `createPowerFromDefinition(def: PowerDefinition, deps: PowerDeps): Power`; `createPower(id, deps)` zostaje i deleguje.
- `src/combat/melee/bladeSchema.ts`: `withBladeOverride(base: BladeDefinition, override?: string | null): BladeDefinition` (nadpisanie `?blade=` wygrywa z ostrzem już rozwiązanym); `resolveBlade` bez zmian.
- `RoomSceneOptions.patches?: readonly DefinitionPatch[]` (domyślnie `[]`); `RoomScene.query('resolvedLoadout')` zwraca kopię `ResolvedLoadout`. `Arena` używa `resolveLoadout(preset, [])`.
- Wartości z `tuning.ts` nie są łatkowane. `Hud` i `FppViewModel` nadal czytają nazwy i modele z globalnych map (łatki ich nie zmieniają); model broni z `ResolvedLoadout` ma pierwszeństwo w `RoomScene`.

### Poziom zagrożenia (F4-05) — `src/world/threat.ts`, `src/enemies/manager.ts`

```ts
threatLevelDef(level: number): ThreatLevel;            // z threat.json; nieznany poziom = błąd
threatModifiers(level: number): StatModifier[];        // źródło `threat:<poziom>`; poziom 0 = []
// RoomPlanner (kompatybilnie, opcjonalny parametr):
planWaves(room, sector, node, rng, threatLevel?: number): WavesDefinition; // domyślnie 0
// EnemyManager:
setSpawnModifiers(mods: readonly StatModifier[]): void; // dla każdego NOWO spawnowanego wroga i bossa
// EnemyDependencies:
spawnModifiers?: readonly StatModifier[];               // dodawane do Stats w konstruktorze wroga, przed Health
```

`maxHealth` (`percent` = `enemyHealth`) i `damage` (`percent` = `enemyDamage`). Wróg startuje z pełnym, powiększonym HP. `RunScene` przekazuje `RunState.threatLevel` do planera; `RoomScene` wywołuje `manager.setSpawnModifiers(threatModifiers(run.threatLevel))` po utworzeniu `EnemyManager`. Opis: `docs/systems/threat.md`.

### Talenty i perki — `src/progression/talents.ts`, `src/progression/perks/`

Opis działania i lista: `docs/systems/talents.md`.

```ts
// MetaManager (meta.ts)
buyTalent(id: string): void;        // poprzedni perk ścieżki i wolne punkty; błąd = Error (pl); emituje talents_changed
resetTalents(): void;               // darmowy, pełny; emituje talents_changed
spentInTree(tree: TreeId): number;  // punkty wydane w zakładce
debugGrantTalent(id: string): void; // bez kosztu i kolejności
hasPerk(perk: TalentPerk): boolean; // 'dualPrimary' | 'thirdPower'

// talentSchema.ts
talentIndex: ReadonlyMap<string, TalentPlace>; // { tree, path, index, node, previous }
perkParams<K extends PerkId>(id: K): PerkParams<K>;

// talents.ts
describeTalent(node: TalentNode): string;      // opis z liczbami
resolveTalents(ids): { modifiers: StatModifier[]; tags: string[]; perks: TalentPerk[] }; // nieznany id = błąd
class TalentSystem { add; set; clear; has; ids; tags }  // stałe modyfikatory ze źródłem `talent:<id>`

// perks/: jedna instancja na scenę
class PerkSystem {
  constructor(ctx: PerkContext, owned: (id: string) => boolean);
  readonly spells: SpellPerks;   // PowerDeps.perks: koszt, siła i skutki rzucenia (`terms(power)` → CastTerms)
  readonly weapon: WeaponPerks;  // zaczep broni: premia strzału (`ShotBoost`), ciepło, przegrzanie
  readonly blade: BladePerks;    // zaczep ostrza: okno parady, blok, fala kombo, powrót rzutu
  readonly invulnerable: boolean;
  attach(): void;                // po rejestracji gracza w DamageSystem i po zmianie zestawu
  readonly counters?: PerkCounters;                 // { casts, spentEnergy, sparkKills }; brak = same zera
  restoreCounters(counters?: PerkCounters): void;   // z `RunState.perkCounters` lub punktu kontrolnego, po `reset`
  step(dt: number): void;        // czas gracza, po ruchu, ostrzu i mocach
  reset(): void; dispose(): void;
}
```

Zdarzenia:

```ts
perk_triggered: { perk: PerkId; user: EntityId; activeS?: number }; // brak = jednorazowo, 0 = koniec, Infinity = ładunek czeka
perk_effect: { perk: PerkId; user: EntityId; kind: 'arc' | 'burst' | 'ring'; point: Vec3; from?: Vec3; radiusM?: number; durationS?: number };
```

`DamageSystem.setLastStand(id, hook | null)` pozwala perkowi zatrzymać śmiertelny cios na 1 punkcie zdrowia. `ProjectileSystem.empower(id, mult)` i `steer(id, target, rate)` wzmacniają i naprowadzają odbity pocisk. `PlayerController.refreshDash()` kasuje odnowienie doskoku.

`NewRunOptions.baseMaxHealth` to bazowe zdrowie gracza; `newRun` liczy z perkami startowe zdrowie i energię. Komendy pokoju: `talent <id>`, `talent all`, `talent reset`; `query('talents')`.

### Integracja runu z meta (F4-06) — `src/progression/metaSave.ts`, `src/ui/metaCommands.ts`, `src/scenes/run.ts`

Opis: `docs/systems/meta.md` (zapis i integracja), `docs/systems/run.md`.

```ts
// src/progression/metaSave.ts — jedyna droga odczytu i zapisu meta (RunScene, kryjówka, komendy debug)
loadMetaManager(store: SaveStore, bus?: EventBus, rules?: MetaRules): Promise<MetaManager>;
// Brak zapisu → stan startowy z danych. Zapis nieczytelny (uszkodzony, nowszej wersji, błąd bazy)
// → stan startowy + console.warn, ale po błędzie odczytu istniejący zapis nie zostanie nadpisany (SaveRefusedError).
saveMetaManager(store: SaveStore, manager: MetaManager, now?: () => number): Promise<void>;
// MetaSave v3: zachowuje createdAt istniejącego zapisu, ustawia updatedAt. Migawka stanu powstaje w chwili
// wywołania, a zapisy do jednego SaveStore idą kolejno (starszy stan nie nadpisze nowszego). Błąd odrzuca obietnicę.

// src/ui/metaCommands.ts — komendy debug meta dla dowolnej sceny
registerMetaCommands(host: { register(name, help, run): () => void } | undefined, manager: MetaManager, store: SaveStore):
  { dispose(): void; settled(): Promise<void> };
// host = ctx.commands. Komendy: `meta state`, `meta xp <n>`, `meta data <n>`, `meta threat <n>`, `meta unlock all`,
// `meta reset`; każda zmiana zapisuje meta (settled() czeka na zapisy).

// RunScene (src/scenes/run.ts)
RunSceneOptions.metaStore?: SaveStore;   // domyślnie IndexedDB
// ?loadout=meta → newRun(seed, 'custom', { loadout: meta.loadout(), talents: state.talents,
//                 threatLevel: state.threat.selected, baseMaxHealth: roomPlayer.maxHealth })
// presety (?loadout=<id>): talenty [], Poziom zagrożenia 0. `continue=1` przyjmuje loadoutId 'custom'.
// run_ended (każdy run): MetaManager.applyRun(summary, runIdOf(state)) → saveMetaManager → clearRun;
// błąd zapisu meta = console.warn, nie blokuje clearRun ani podsumowania.
query('meta'): MetaState;                 // kopia
query('level'): LevelInfo & { talentPoints: number; freePoints: number };

// src/ui/runScreens.ts
RunScreenView.meta?: Pick<ApplyRunResult, 'rewards' | 'levelBefore' | 'levelAfter' | 'threatUnlocked'>;
RunScreenActions.hub?(): void;            // przycisk „Wróć do kryjówki” (pierwszy na podsumowaniu), ?scene=hub (+debug=1)
```

`RunScreenView.meta` jest ustawiane tylko, gdy `applyRun` naliczył nagrody (`applied: true`). Teksty: `src/data/ui/meta.pl.json`, sekcja `summary`. Nowy run z podsumowania runu z ekwipunkiem własnym wraca pod `?loadout=meta`.

## Zagrożenia w pokojach

`src/world/roomSchema.ts`: `Hazard` to unia `electric_field` (id, position, size,
opcjonalny cycle), `explosive_barrel` (id, position), `laser_gate` (id, from, to,
cycle). `HazardCycle = { onS: number; offS: number; offsetS?: number }`.
`RoomDefinition.hazards?: Hazard[]`; identyfikatory są unikalne w pokoju.

`src/world/hazards.ts`: `HazardState = { id: string; kind: Hazard['kind'];
phase: 'off' | 'warn' | 'on'; alive: boolean; phaseT: number }`.
`HazardSystem` przyjmuje bus, damage, entities, hurtboxes, world, playerId,
hazards, tuning oraz `targets(): HazardTarget[]` (id, środek position, radius,
halfHeight osi pionowej kapsuły). Metody: `step(dt)`, `state(): HazardState[]`,
`targetIds(): EntityId[]`, `detonate(id: string): boolean`, `dispose()`.
Zdarzenia pozostają bez zmian; śmierć beczki wykrywa `damage_dealt.killed`.
Render `HazardView(hazards)` udostępnia `root`, `update(states, alpha)`, `dispose()`.
Pokój: `query('hazards')`, komendy `hazard list`, `hazard detonate <id>`.
Szczegóły: `docs/systems/hazards.md`.
## Z3: wykończenia ostrzem

- `enemy_executable: { id: EntityId; ready: boolean }` — wyłącznie zmiana gotowości.
- `execute_performed: { attacker: EntityId; target: EntityId; point: Vec3; style?: ExecutionStyle }` — udane wykończenie; dla synergii zdarzenie bez celu.
- `DamageSystem.isInvulnerable(id): boolean` — odczyt okna po trafieniu i callbacku nietykalności, bez zmiany stanu.
- `BladeDeps.tryExecute?: () => boolean` — przed startem lekkiego combo; true konsumuje atak i resetuje combo. Rzut, ciężki i dash-cięcie nie wołają haka.
- `BladeView.execution` zawiera `style, timeS, durationS, contactS, endS, phase, phaseT` lub null. Starsze wywołania bez stylu zachowują parę phase i phaseT. Zegar korzysta z czasu gracza i `BladeDefinition.timeScale`.
- `ExecuteSystem` (`combat/melee/execute.ts`): konstruktor przyjmuje bus, damage, tuning, owner, statuses (`StatusQuery`), `enemies()` (id, kind, position), `aim()` (origin, dir), `addEnergy`, `heal`; opcjonalny `castWall` odrzuca zasłonięte cele.
- `src/data/melee/executeRewards.json`: `energy` i `heal` to skończone, nieujemne liczby walidowane przy ładowaniu. System przekazuje je do `addEnergy` i `heal` po potwierdzonej śmierci celu.
- `step(dt)`, `tryExecute(): boolean`, `readyIds(): readonly EntityId[]`, `targetId(): EntityId | null` (odczyt celu dla HUD), `invulnerable(): boolean` (odczyt dla rejestracji gracza), `dispose()`.
- HP/maxHP pochodzą z DamageSystem. `kind === 'boss'` wyklucza cel, `kind === 'executor'` wybiera próg elity. Pozycja celu to środek korpusu, nie stopy.
- Sceny krokują system po statusach w czasie świata. W pokoju i arenie callback nietykalności gracza łączy dash i wykończenie. Render korzysta z gotowości i celu HUD zapisanych w kroku symulacji.
- `melee-test`: `query('executable')` zwraca gotowe ID. Komenda `execute prepare` ustawia HP żywych manekinów powyżej progu na wartość progu gotowości, a `execute ready` wypisuje gotowe ID z ostatniego kroku.


### Z8: widoki i kamera debug

`readyIds()` zwraca stały widok `readonly EntityId[]`, aktualizowany w miejscu,
nie snapshot. Sceny wykorzystują pulę `ExecuteEnemy` i jedną tablicę.
Render czyta gotowość i cel zapisany po ostatnim kroku symulacji.

Komendy `RoomScene` i `Arena`: `tp <x> <z> [yawDeg] [pitchDeg]` teleportuje
na aktualnej wysokości i ustawia obrót (domyślnie 0, 0); w `RoomScene` opcjonalny
piąty argument `floorY` stawia gracza na podłodze tej wysokości (piętra, wykopy);
`look <yawDeg> [pitchDeg]` ustawia sam obrót (pitch domyślnie 0).
Yaw 0 = -Z; pitch ograniczony przez `tuning.player.maxPitchDeg`.
Zmiana stanu i interpolacji jest natychmiastowa, także w pauzie.
Query `playerPos` zwraca pozycję, `playerLook` → `{ yawDeg, pitchDeg }`.


### Ekrany ładowania: splasharty i porady

`SplashEntry.position?: [number, number]` określa procenty CSS `object-position`
(x, y od 0 do 100, domyślnie środek). Start i `RunScreenView.splash` używają
tego samego kadru. `scenes`, `rooms` i `themes` są metadanymi ilustracji.
`loadingTips.ts`: `loadTips(unknown)` zwraca walidowane porady z etykietami
lub pustą listę, `getTips()` waliduje dane leniwie, `pickTip(key)` wybiera
deterministycznie przez `hashSeed`. Wspólny dekoracyjny widok porad rotuje
co `tuning.ui.loadingTipS`, a jego `dispose()` usuwa timer. Klucz startowy:
scena + seed; klucz pokoju: run + seed + currentNodeId.
`pickSplash(maxAct = 1, all?, random?)` losuje tylko spośród `act <= maxAct`;
`unlockedSplashAct(victories)` zwraca akt 1–4 z `tuning.ui.splashActVictories`,
a `readSplashAct(store?)` z `bootSplash.ts` czyta go z meta-zapisu (błąd = 1).

### Przygotowanie modeli instancji dużych aren (ADR 0011)

`batchInstancedTemplate(root: Object3D, owned: Set<BufferGeometry>): void`
(`render/staticBatch.ts`) scala zgodne siatki klonu GLB według materiału,
z zachowaniem lokalnych transformacji. Geometrie wynikowe należą do sceny.
Host dużej areny z `spawnRing` przygotowuje jeden szablon na model i rozmiar,
potem tworzy instancje i scala statykę, dzieląc je przestrzennie budżetem trójkątów
(`tuning.arena.batchTriangleBudget`, dolny próg `batchCellM`); cache źródłowych GLB pozostaje
niemutowany. Końcowe scalanie świata nadal odbywa się raz.
`batchStaticGeometry(root, owned, { cellSize?, triangleBudget? })` bez `triangleBudget` dzieli stałą
siatką `cellSize` (hub, pokoje); `partitionByTriangles(items, budget, minExtentM)` to czysty podział
używany przez scalanie i instancje areny.
`Weather.rain` jest `Mesh` z `InstancedBufferGeometry` (ruch kropli w shaderze wierzchołków,
bez `instanceMatrix`); liczbę rysowanych kropli zwraca `Weather.rainCount`, a referencję CPU
równań shadera `Weather.dropCenter(i, out)` i `Weather.dropMatrix(i, out)`.

Materiały bloków Estakady: `gas_station_tiles`, `highway_asphalt_worn`,
`scaffold_planks`, `hazard_stripes_worn`; odpowiadają identyfikatorom tekstur.

## Fauna kryjówki

- `HubLayout.fauna?`: `cat?: { route: {x,z}[]; restS: [min,max]; speedMS? }` (pętla, minimum 3 punkty) i `rats?: { lanes: {from: Vec3; to: Vec3}[]; intervalS: [min,max] }`.
- `HubFaunaRuntime(layout, rng, tuning.hub, bus?)`: czysta symulacja; `step(dt, playerPosition, playerVelocity)`, `placeCat(playerPosition, yaw)`, `forceRat(playerPosition)`. Stan pozycji poprzednich/bieżących oraz dystans chodu służą interpolacji widoku. Bez koliderów. Głaskanie kota jest w symulacji: `petFocus(eye): HubFocusBox | null` (zasięg poziomy XZ `tuning.hub.catPetRangeM`; `null`, gdy kot ucieka, wraca albo trwa głaskanie), `pet()` (kładzie kota, ustawia `restLeftS`/`fleeCooldownS`/`meowCooldownS`, emituje `hub_fauna_sound { kind: 'meow' }`) oraz `petLeftS`/`previousPetLeftS` (czas gestu dla widoku). Widok `HubFauna` tylko rysuje.
- `src/data/hub/interactions.json` jest walidowany schematem `hubInteractionsSchema` (`src/world/hubSchema.ts`, `loadHubInteractions`; zwalidowany obiekt: `hubInteractions` z `src/world/hubInteractions.ts`). Zawiera tylko geometrię, pozycje dłoni i kolory (zupa Heli, głaskanie kota); liczby „feel” są w `tuning.hub` (`catPet*`, `soup*`), etykieta „Pogłaszcz Węgielka” w `props.pl.json` (`labels.petCat`).
- `hubTargetCandidates(...)` i `selectHubTarget(..., blocked?)` (`src/world/hubStations.ts`): lista celów interakcji (stacje, NPC, rekwizyty, kot) trafionych promieniem z oka od najbliższego; `blocked(candidate)` pozwala pominąć zasłonięte cele i wziąć kolejny. `HubScene` zasłania cel kolliderem bloku, którego górna krawędź jest wyżej niż `tuning.hub.losOccluderMinTopM` nad podłogą. `query('hubTarget')` zwraca bieżący cel interakcji (debug/testy).
- `hub_fauna_sound: { kind: 'meow' | 'rat'; point: Vec3 }`: kosmetyczne zdarzenie przestrzennego SFX. Mruczenie jest ruchomym źródłem ambience `purr`, aktywnym podczas odpoczynku kota.
- `AudioSystem.updateAmbienceSource(index, position, gain)`: aktualizuje istniejące źródło skopiowane przez `setAmbience`, bez restartu grafów. `HubSoundscape` przyjmuje opcjonalne dodatkowe źródła na końcu listy.
- Debug: `hub cat`, `hub rat`; `query('hubFauna')` zwraca `{ cat: {x,z,state} | null, rats: number }`. Teleport kota wymaga bezpiecznej drogi do trasy; przy przeszkodzie komenda zgłasza brak miejsca.

## Arena wyzwań F6

- `arenaMutatorSchema` waliduje definicje z `src/data/mutators/*.json`.
  `rollArenaMutator(rng)` wybiera jedną definicję z katalogu posortowanego po
  ID w osobnym strumieniu `rng.fork('arena-mutator')`.
- `Arena` w wariancie `arena-mutators` przekłada efekt na `StatModifier`.
  `gravityScale` (baza 1) skaluje grawitację gracza i świata Rapiera.
  `moveSpeed` trafia do `EnemyManager.setSpawnModifiers`;
  `arenaLightScale` (baza 1) skaluje światła globalne tej sceny.
  Mod modyfikujący `ammoCapacity` (baza 0) włącza wspólny limit dla broni gracza.
- Opcjonalne `WeaponDeps.ammo` udostępnia `available()` i `consume()`.
  Broń zużywa jednostkę na wystrzał lub takt lasera, również przy pudle.
  Pula odnawia się przy restarcie areny i jest wspólna dla wszystkich slotów.
- `BuildSelect.setBriefing(text)` wyświetla opis mutatora przed wyborem zestawu,
  a `Hud.setArenaMutator(text, ammo)` pokazuje aktywny warunek i opcjonalną
  pozostałą amunicję. `query('mutator')` zwraca aktywną definicję i bieżące
  wartości. Konsola debug `mutator [id|seed]` wyświetla albo zmienia mutator
  i resetuje arenę.

## Nieskończona strefa (F6)

- `?scene=endless` uruchamia wariant `Arena`. `src/world/endless.ts` waliduje
  dane z `src/data/modes/endless.json` i planuje kolejną falę na żądanie.
  `WaveDirectorDeps.endlessWave(wave)` przyjmuje numer od 1 i zwraca skład
  oraz interwał spawnu. Zdarzenia `wave_started` i `wave_cleared` zachowują
  numerację przez całą próbę. W tym wariancie `totalWaves` to `Infinity`,
  a `spawnLog` opisuje bieżącą falę.
- Host używa `rollArenaMutator`, `EnemyManager.setSpawnModifiers` oraz
  `ImplantSystem` i `SynergySystem`. Oferty oraz mutatory korzystają z osobnych
  strumieni `Rng` dla numeru fali. Interwały fal są w `tuning.endless`.
  Stacja Areny w kryjówce udostępnia automatycznie linki przekazane przez
  `HubScreenActions.openArenaMutators`, `openDailyChallenge` i `openEndless`.
- `SaveStore.endless.loadBoard(profile)` zwraca lokalne top 10. `loadBest(profile?)`
  zachowuje format `{ wave, elapsedS }`. `finish(score, updateMeta?, profile?)`
  zapisuje wynik w tabeli wskazanego profilu (domyślnie `endless`). Format v2
  przenosi rekord v1 do tabeli `endless`. Wynik to ukończone fale i czas
  aktywnej gry. Przy remisie wygrywa krótszy czas. `finish` wybiera rekord
  w transakcji, w której może też zapisać meta zwrócone przez synchroniczne
  `updateMeta`. Callback może zwrócić `null`, aby zachować bieżące meta.
  Wynik `finish` zawiera `{ board, rank }` z tej samej transakcji. `rank` liczy się od 1
  i jest `null` poza top 10. Wiersz zawiera falę, czas, poziom zagrożenia, datę ISO,
  seed, wyposażenie (`weapons`, `powers`, `blade`), drużynę i aktywne mutatory.
  Wiersz przeniesiony z v1 ma puste listy i `null` dla nieznanych wartości.
  `MetaManager.applyRun` przyjmuje rozliczenie strefy jako ograniczoną
  liczbę jednostek nagrody za pokoje, z kluczem idempotencji próby.
- `query('endless')` zwraca wynik bieżącej próby, rekord, implanty i dostępne
  oferty. Debug: `endless` pokazuje stan, `endless wave <n>` skacze do fali.
  Próby zmodyfikowane komendami areny nie naliczają nagród ani rekordów.

## Tryby areny S2b-01

`ModeId` pochodzi ze schematu danych trybów (`conquest` | `assault` | `heist`). Opcjonalne `RunState.modeId`
i `RunSummary.modeId` są zachowywane przez zapis v4. Tryb i misja wykluczają się.
`Conquest` prowadzi punkty, pulę, wybór spawnu i celów ruchu; host pokoju dostarcza
żywych wrogów i pozycję gracza. `conquest_captured: { id: 'A' | 'B' | 'C';
owner: 'player' | 'enemy' }` informuje HUD o pełnym przejęciu.
`Enemy.moveGoal?: Vec3` kieruje marszem poza zasięgiem wykrycia z tuningu trybu;
brak celu zachowuje zwykłą walkę. `RunManager` kończy arenę istniejącym `finish()`.
Przy zwycięstwie `roomsCleared = rewardRooms`, przy porażce 0; bez bonusu kampanii.
Wznowienie niezakończonej areny rozpoczyna jej pojedynczy pokój od początku,
jak wznowienie pokoju zwykłego runu; zakończona arena zachowuje podsumowanie.

### Szturm S2b-02

`Assault` zarządza trzema sektorami, parą stacji A/B, pulą żyć i zegarem
odrodzenia. `stations: MissionObjectives` używa tych samych reguł sabotażu co
misje; `MissionView` rysuje aktualną parę. Konstruktor celów wymaga jedynie
`Pick<MissionDefinition, 'objectives'>`. Host przekazuje istniejący hook wybuchu.
`step(dt, player)` przesuwa front dopiero po obu stacjach; `died()` odejmuje
życie raz, `stepRespawn(dt)` zgłasza gotowość po czasie z danych. Podczas
odrodzenia symulacja pokoju czeka. Host resetuje zdrowie, energię, statusy,
moce, ostrze i broń oraz teleportuje gracza na początek aktywnego sektora.
`spawnPosition(room, player, enemies, rng)` wybiera bezpieczne miejsce spośród
punktów posiłków aktywnego sektora; `moveGoal` kieruje obroną stacji.
`RunManager` pozostawia obsługę śmierci w Szturmie hostowi; host runu wywołuje
istniejące `finish('death')` wyłącznie dla `query('assault').outcome === 'death'`.
Zapis pozostaje v4, rozliczenie nagród i pozostałe tryby nie zmieniają reguł.
Debug: `assault destroy <A|B>`, `assault lives <n>`, `query('assault')` zwraca
sektor, liczbę sektorów, stacje z postępem i lontem, życia, czas odrodzenia i wynik.

### Kradzież rdzenia S2b-03

`Heist` jest modelem bez renderu: `step(dt, player, enemies)` otrzymuje pozycję
gracza i żywych wrogów (`id`, `position`). Stan rdzenia: `base`, `player`,
`dropped`, `enemy`; `carrierId` wskazuje nosiciela. `killed(id, position)` upuszcza
rdzeń natychmiast przy śmierci nosiciela. `died(position)` upuszcza rdzeń gracza
i odejmuje życie raz; `stepRespawn(dt)` zgłasza odrodzenie przy ewakuacji.
`grab`, `drop`, `extract`, `setLives` służą debugowaniu; `extract` wymaga rdzenia.
`snapshot()` przekazuje HUD-owi pozycję, stan, nosiciela, postęp ewakuacji,
życia, czas odrodzenia, czas gry i wynik. Spawny wybiera `spawnPosition` jak
w Szturmie. `PlayerController.setCarry(speed | null)` nakłada modyfikator
`heistCarry` na `moveSpeed`, przerywa dash/slide i blokuje sprint/dash nosiciela.
Host kończy run dopiero po wyniku modelu; zapis v4 i kolejność nagród pozostają.

`Enemy.setCarry?(carry: EnemyCarry | null)` otrzymuje `speedMultiplier` oraz
`defendRangeM`. Host heist ustawia je wyłącznie aktualnemu nosicielowi, a po
utracie rdzenia przekazuje `null`. Assaulter/Gunner nakładają odwracalny
StatModifier `heistCarry` i używają `defendRangeM` zamiast zwykłego zasięgu
reakcji przy `moveGoal`. Marsz przerywa atak poza tym promieniem, lecz nie
ogłuszenie ani kontrolę Rezonansem. Bez carry zachowanie pozostaje dotychczasowe.

## Misje (ADR 0008)

`loadMission` waliduje dane i zgodność pokojów. `generateMissionMap(mission, sector, seed)` generuje stałe węzły. `MapNode.fixed` przechowuje pokój, cele i finał. Opcjonalne `RunState.missionId`, `objectives`, `objectiveProgress` zachowują zgodność dawnych runów. `RunManager` blokuje ukończenie pokoju do wykonania jego celów. `RunSummary.missionCompleted` oznacza ukończony finał. Kampania w meta przechowuje ukończone misje i jednorazowy debrief; firstClear jest rozliczany przez applyRun.

`RoomScene.missionState()` eksportuje migawkę celów do hosta; `RunManager.updateObjectives()` aktualizuje ją wyłącznie w aktywnej misji. `RoomSceneOptions.missionSignal(trigger)` przekazuje wyzwalacze radia do kolejki `MissionRadio` hostowanej przez run (kolejka przeżywa zmianę pokoju). Obrażenia i efekty eksplozji korzystają z istniejącego DamageSystem i EventBus.

### Wyzwalacze i kolejka radia

Wpis radia misji: `{ trigger: string; priority?: RadioPriority; lines: DialogueLine[] }`,
`RadioPriority = 'tactical' | 'story'` (`RADIO_PRIORITIES`; brak pola = `tactical`).
`trigger` musi pasować do `RADIO_TRIGGER` (`world/missionSchema.ts`):

| Wyzwalacz | Zgłasza | Kiedy |
| --- | --- | --- |
| `runStart` | host runu / `MissionScene` | start (także po wznowieniu) |
| `enterNode:<n>` | `RoomScene`; w scenie liniowej pole `radio` sekcji poziomu | wejście do węzła warstwy `n` / sekcji |
| `objective:<id>:started`, `:done`, `:paused`, `:progress:<0-100>` | `MissionObjectives` przez `missionSignal` | stan celu |
| `objectivesDone` | `MissionObjectives` | wszystkie cele `done` |
| `boss:phase:2`, `boss:phase:3`, `boss:defeated` | host | faza i śmierć bossa; czyszczą kolejkę |
| `enterSection:<id>` | tylko `MissionScene` | pierwsze wejście w strefę sekcji poziomu |
| `encounter:<id>:started`, `encounter:<id>:done` | tylko `MissionScene` | start i ukończenie spotkania poziomu |
| `checkpoint:<id>` | tylko `MissionScene` | zapis punktu kontrolnego (nie startowego) |

Id w `enterSection`, `encounter` i `checkpoint` nie zawierają `:` ani białych znaków;
`MissionScene.init` odrzuca misję, której wyzwalacz wskazuje nieznaną sekcję, spotkanie
lub punkt poziomu.

```ts
// ui/missionDialogue.ts — kolejka bez DOM
interface RadioLine { speaker: DialogueLine['speaker']; text: string }
interface RadioCard extends RadioLine { priority: RadioPriority }
class RadioQueue {
  readonly active: RadioCard | undefined;
  readonly pending: Readonly<Record<RadioPriority, number>>;
  push(lines: readonly RadioLine[], priority: RadioPriority): void;
  unshift(lines: readonly RadioLine[], priority: RadioPriority): void; // dalsze strony kwestii
  setCombat(combat: boolean): void;
  hold(seconds: number): void; // czas bieżącej karty
  requeueActive(): void;
  clear(): void;
  step(dt: number): RadioCard | null | undefined; // nowa karta | schowaj | bez zmian
}
// ui/missionUi.ts
class MissionRadio {
  signal(trigger: string): void;
  setCombat(combat: boolean): void; // host: czy trwa walka
  snapshot(): { active: RadioCard | null; pending: Readonly<Record<RadioPriority, number>> };
  step(dt: number): void;
  dispose(): void;
}
```

Reguły: jedna karta naraz; `tactical` gra od razu i przerywa kartę `story` (przerwana
wraca do kolejki, jeśli nie minęło `radioStoryReadFraction` jej czasu); `story`
rusza po `tuning.mission.radioCalmDelayS` bez walki albo, pojedynczo, po
`radioStoryMaxWaitS` czekania. Host, który nie woła `setCombat`, nie wstrzymuje `story`.
`MissionScene.query('missionRadio')` zwraca `snapshot()`.

`DialogueLine` zawiera `speaker`, `text` i opcjonalne `shortText` dla radia. `MissionDialogue` przyjmuje uporządkowane sekcje `{ title?, lines, interlude? }` odprawy lub debriefu. Właściciel montuje i fokusuje `root` oraz wywołuje `dispose()` przy zamknięciu widoku, co zwalnia też timery.

## Pogoda i areny Przejęcia

- `RoomDefinition.weather?: string`: id profilu z `src/data/weather`; brak zachowuje
  pogodę motywu bez zmiany parametrów. `CityDressing.setWeather(id)` przełącza
  oprawę i tło audio bez wpływu na symulację. `dispose()` przywraca ustawienia.
- `RoomDefinition.ambientFx[]` obsługuje `kind: "fire"` (płomienie, żar i dym)
  oraz `kind: "smoke"` (dym). `position` określa podstawę efektu,
  `scale` skaluje efekt przestrzennie (domyślnie 1, średnica około 0,6 m dla ognia),
  a `rate` podaje emisje płomieni lub dymu na sekundę. Dla ognia tempo żaru i dymu
  rośnie proporcjonalnie do `rate`. Wartość 0 wyłącza emiter.
- `RoomDefinition.arena?`: punkty A/B/C oraz parametry scalania i nawigacji areny;
  opcjonalne `spawnPoints` nadpisuje spawny tylko dla trybu, `exclusive` wyłącza
  pokój ze zwykłych pul. Spawny gracza pozostają w danych pokoju. `blocks[].instance?`
  oznacza powtarzalną bryłę do InstancedMesh; `blocks[].rotation?` opisuje obrót
  identycznej bryły renderu i statycznego collidera (radiany XYZ).
- `RoomDefinition.weatherFloorY?: number` (pole oprawy): najniższa podłoga opadu
  i efektów otoczenia (`Weather`, `AmbientFx`); brak = `playerSpawn.y`. Areny
  wielopoziomowe (ulica pod dachami) podają tu dno, a bryły kamienic zasłaniają
  deszcz `rainShelters`. `lights[].floorY?: number`: wysokość plamy światła na
  podłodze pod światłem; brak = podłoga sceny. Latarnie z dekoracji dostają
  `floorY` = podstawa latarni. Pola kosmetyczne, bez wpływu na symulację.
- `ModeDefinition.arenas`: uporządkowana lista id pokoi; odczyt starego `roomId`
  i `points` pozostaje obsługiwany. `selectArena(mode, seed?, override?, debug?)`
  wybiera pierwszy pokój bez seeda, a z seedem deterministycznie przez `Rng`.
  Debug dopuszcza override wyłącznie z listy. `modeForArena` wiąże punkty z pokojem.
- Szturm i Kradzież rdzenia na dużych arenach: `RoomDefinition.arena.assault?`
  (`{ sectors: { playerSpawn, stations: [Vec3, Vec3], spawnPoints }[] }`, 3–4 sektory)
  i `arena.heist?` (`{ playerSpawn, base, extraction, spawnPoints }`). `assault.json` i
  `heist.json` mają `arenas?: string[]`; `roomId` pozostaje małym pokojem.
  `selectArena(mode, seed?, override?, debug?)` przyjmuje dowolny tryb (`mode.id`, fork
  `Rng` `<id>-arena`); override akceptuje listę `arenas` albo `roomId`.
  `assaultForArena(mode, room)` i `heistForArena(mode, room)` zwracają definicję trybu
  z układem areny (`HeistDefinition.playerSpawn?`: start i odrodzenie, domyślnie
  `extraction`). `Assault.spawnPosition` i `Heist.spawnPosition` przyjmują opcjonalny
  predykat zasłonięcia jak `Conquest`. `modes.ts` eksportuje `assaultMode`, `heistMode`
  i `modeSources` (listy aren). Liczby: `tuning.modes.assault`, `tuning.modes.heist`.
- `NewRunOptions.arenaId?`: wybrana arena, utrwalana jako istniejące
  `MapNode.fixed.roomId`; brak nowej wersji zapisu. Stare zapisy combatRing działają.
- `ArenaNavigation`: czysta siatka przechodniości i pola odległości A/B/C;
  host RoomScene przekazuje następny widoczny waypoint przez istniejące
  `Enemy.moveGoal`. Zwykłe AI i zwykłe runy nie korzystają z tej nawigacji.
- `EnemyManager.step(dt, navigation?)` przyjmuje cele trybu w `Enemy.moveGoal`.
  Na początku kroku wsad wyznacza prefiksy ścieżek i kandydatów do separacji.
  Kolejność wrogów jest kolejnością spawnu. Konkretna kolizja i siła separacji
  nadal korzystają z aktualnych pozycji w chwili ruchu danego wroga.
  `ArenaNavigation.path/next` pozostają dostępne dla sojuszników i walidacji.
  Wsad zastępuje `moveGoal` węzłem trasy i ustawia `Enemy.moveGoalFinal`
  (`false` = węzeł pośredni). Host ustawia `moveGoal` na cel końcowy
  i `moveGoalFinal = true` w każdym kroku; sceny prototypowe nie wołają `next`.
- `AudioSystem.setAmbience` obsługuje także syntetyczne warstwy `rain` i `wind`.
  Pogoda podąża źródłami za kamerą, wykorzystując istniejące odblokowanie i pauzę.

## Integracja modeli portu

`city_*` i `port_*` bloków używają wspólnego cache `cloneCityModel`
(`/assets/models/city/`) i zachowują materiały nazwane w GLB.
`blocks[].instance` w arenie grupuje siatki modelu w komórkach `batchCellM`.
Okucia i nadruki wariantów koloru tego samego kontenera współdzielą partie;
pojedyncze sztuki trafiają do zwykłego scalania statyki. Bez modelu pozostaje
instancjonowana bryła. Obrót stosuje się wokół środka collidera w `RoomScene`.
`RoomDefinition.blocks[].visible?: boolean` (domyślnie true) pozwala opisać
wyłącznie collider rekwizytu z `decor` (nogi suwnicy, nadwozie wózka,
maszt, płyta i balustrady pomostu), bez dodatkowej widocznej bryły.
Modele `port_lashing_platform` mają osobne collidery płyty i balustrad.
Materiały `container_navy/olive/ochre/graphite`, `crane_paint`,
`quay_concrete`, `quay_lines`, `rubber_fender`, `steel_grating` korzystają
z miejskiego shadera i uniformu mokrości; parametry są w walidowanym
`src/data/render/portMaterials.json`. Światła masztów są definicjami
`lights[]` pokoju i konkurują o istniejącą pulę `CityLights`.
Rodzaje `gas_station_tiles`, `highway_asphalt_worn`, `flood_brick_algae`,
`boardwalk_planks`, `canal_stone_wall` (modele `hw_*`, `roof_*`, `dock_*`,
`overpassRoofsDocksKinds`) są w `src/data/render/arenaMaterials.json` z opcjonalnym
polem `flat: true`: płaska barwa `tint` bez tekstury i shadera miasta do czasu
dodania tekstury `surfaces/<id>.webp`.

## Wielopoziomowe areny Przejęcia

`RoomDefinition.blocks[].walkable?: boolean` jawnie oznacza powierzchnie
chodzone nowych aren. Płyty są poziome lub obrócone wyłącznie wokół Z
(rampy w osi X). `arena.navigationMaxRiseM?` ogranicza różnicę wysokości
sąsiednich komórek, `arena.navigationHeadroomM?` określa wolną wysokość.
Oba parametry są wymagane przy blokach walkable. ArenaNavigation zachowuje
naziemną ścieżkę portu; dla walkable buduje warstwy wysokości i łączy je
wyłącznie przez ciągłe płyty/rampy. path/next zwracają Vec3 powierzchni,
Enemy.moveGoal nadal steruje ruchem XZ, a wysokość rozwiązuje Rapier.
Walidacja trybu sprawdza pełne koła punktów i drogę od gracza oraz spawnów
do każdego punktu; nie rzutuje wysokich punktów na grunt. Zwykłe spawny
posiłków pozostają na playerSpawn.y; dotychczasowa preferencja punktów wroga
zachowuje wysokość danego punktu. Brak zmian kontraktu walki i zapisu.
Kapsuła wroga (`EnemyBody`) ma autostep z `tuning.enemies.stepHeight/stepMinWidth`
(przyciąganie do podłoża `snapToGroundDistance` domyślnie 0 = wyłączone: gubiło
trasę przy barierze wykopu Budowy), więc wchodzi po schodach, które nawigacja uznaje za chodzone (wznios ≤ `navigationMaxRiseM`).

# Misja liniowa M01 (kontrakt D1–D8)

`MissionDefinition.level?: string` wybiera scenę `mission`; brak pola zachowuje misję-run.
`LevelDefinition` (`world/levelSchema.ts`) reużywa pola schematu pokoju i dodaje
`objectiveOrder`, `objectivePositions`, `encounters`, `checkpoints`, `gates`, `sections`.
Zależność ma postać `{ kind: 'objective' | 'encounter', id }`; strefa to box (pełne
`size`) albo sphere (`radiusM`). `loadLevel(data, mission, waves)` waliduje referencje.
`LevelRuntime` jest czystą symulacją wyzwalaczy i bram; nie zna renderu ani RunState.

`RoomCombatState` to minimalny stan wyposażenia i zasobów bez mapy runu.
`RoomSceneOptions.linearMission` przekazuje definicję, kolejność i zapisane stany
celów; `reinforce(wave, key)` deleguje posiłki do hosta. `manualEncounter` wyłącza
automatyczne kończenie pokoju tylko przy `linearMission`.
`objectiveModel()`, `setLevelGate(id, block, open)`, `teleportPlayer(position, yawDeg)`,
`resetLevelCombat(position, yawDeg)` i `removeEncounterEnemies(ids)` są API hosta
misji; spawn przez istniejące `spawnEncounterEnemy` respektuje wspólny limit.
`staticCellSize` w opcjach włącza scalanie statyki w komórkach.
`HudOptions.deathScreen=false` pozwala hostowi misji odradzać bez nakładki śmierci;
`showWaves=false` ukrywa etykiety i banery fal, gdy HUD pokazuje bieżący cel.
Scena nie zwalnia pointer lock przy automatycznym odrodzeniu; rzeczywista utrata fokusu nadal pauzuje grę w core/input.

SaveStore v6 dodaje osobny rekord `mission`: `loadMission`, `saveMission`,
`clearMission` (opcjonalne w portach starszych testów; wymagane przez scenę mission).
Migracja meta/run 5→6 jest tożsamościowa: nowy rekord nie istniał w v5 (v5 = naszywki Iskry).
`MissionSave` zawiera id próby, misji i poziomu, seed, checkpoint, stany celów,
spotkania zakończone przed checkpointem, czas, zamrożony ekwipunek i flagę ukończenia.
Zapisy są szeregowane. Cel done jest zapisywany od razu; śmierć zachowuje cele done,
zeruje częściowe interakcje i spotkania po checkpoincie. Ukończony rekord pozostaje
do udanego rozliczenia meta, potem jest usuwany. Pierwsze ukończenie misji liniowej daje zwykłe nagrody runu z `computeRunRewards` oraz jednorazowy bonus `firstClear`, każde kolejne ukończenie daje same zwykłe nagrody runu, a próba nieukończona daje 0 nagród.
`MetaManager.applyRun` chroni tę samą próbę przez `appliedRunIds`, a bonus `firstClear` przez `campaign.completed`. Powtórka misji liniowej płaci `missionRepeatMult` zwykłej nagrody. `claimMissionBonuses(missionId, bonuses: { id, data }[]): ReadonlyMap<id, NOX>` wypłaca premie za cele dodatkowe raz na zapis (`campaign.paidBonuses?: string[]`) i zwraca tylko kwoty wypłacone teraz.

Scena: `?scene=mission&mission=m01-maszty[&continue=1]`. Debug: `mission start <id>`,
`checkpoint <id>`, `objective done <id>`, `encounter clear`; `query('mission')`
zwraca cele, checkpoint, aktywne/zakończone spotkania, otwarte bramy i stan hosta.
Tablica udostępnia misje z poziomem; pozostałe pokazuje jako „Wkrótce”. Opcjonalny
`HubPanelContext.missionSave` udostępnia checkpoint dla przycisku kontynuacji.

### Profile śniegu i popiołu (ADR 0011 D6)
`WeatherProfile.precipitation.kind` obejmuje `snow` i `ash`. Te rodzaje wymagają
`flakes: { sizeM, swayM, swayPeriodS, windScatter, secondaryColor }`; `speed`
pozostaje prędkością opadania w m/s. Pozostałe rodzaje ignorują `flakes`.
`surface.snowCoverage` (0..1, domyślnie 0) i `snowColor` sterują matowym,
rozjaśnionym wierzchem przez wspólne uniformy urbanMaterials. Opcjonalny
`sky.horizonColor` ustawia istniejącą łunę nieba; brak przywraca kolor motywu.
Ambience profilu dopuszcza istniejącą warstwę `generator` z miksem `gain`.
Zmiany pozostają kosmetyczne; CityDressing przy wyjściu przywraca uniformy i łunę.

## Duże areny (ADR 0011)

`conquest_captured` zawiera identyfikator A–E. Mapa `owners` obejmuje tylko
punkty używane przez arenę. `Conquest.spawnPosition` przyjmuje opcjonalny
predykat zasłonięcia posiłków przez geometrię Rapiera.

`worldEnvelope(blocks, origin)` zwraca obwiednię obracanych brył, jej środek,
promień XZ i wysokość. `SceneAtmosphere` przyjmuje obwiednię oraz kamerę
perspektywiczną i przywraca projekcję kamery przy zwalnianiu sceny.
`query('horizon')` zwraca bieżące parametry projekcji, panoramy i mgły.
`arena.water: { shoreZ, y, color }` przekazuje do `SceneAtmosphere` parametry
kosmetycznej tafli na południe od kei, rozciągniętej do horyzontu bez collidera.
`RoomScene.render` może otrzymać pozycję i obrót wolnej kamery debug.

### Materiały i generator Zajezdni Maglev
`BlockMaterial` dopuszcza `rail_ballast`, `rail_sleeper_concrete`,
`maglev_body_panel`, `snow_asphalt` i `snow_concrete`. Nowe nazwy wskazują
semantyczne tekstury surfaces, bez zmiany materiałów pozostałych map.
`ArenaBuilder.point` przyjmuje A–E, zgodnie z istniejącym `capturePointsSchema`.
`stairs` biblioteki narzędzi przyjmuje opcjonalne `walkable` (domyślnie true).
False wyłącza powierzchnię i ostrzeżenia AI, zachowując kolizję oraz kontrolę
limitów schodów gracza.

## Wyzwanie dnia

- `localChallengeDate(now?: Date)` zwraca `RRRR-MM-DD` według lokalnego kalendarza.
  Ten identyfikator dnia jest też seedem runu. `dailyChallenge` ładuje z JSON
  i waliduje preset startowy oraz trudność.
- `SaveStore.challenge?: ChallengeSavePort` obsługują oba wbudowane magazyny.
  `loadHistory()` zwraca kopię rekordu `data → wynik | null`. `begin(date)`
  atomowo rezerwuje dzień, zwracając `false`, jeśli próba już istnieje.
  `finish(date, result)` zapisuje pierwszy wynik zarezerwowanej próby i jest
  idempotentne. Wynik zawiera rezultat runu, czas symulacji, liczbę zabitych
  wrogów i ukończonych pokoi. `null` oznacza rozpoczętą próbę bez wyniku.
- Rekord `challenge` w IndexedDB ma własne pole `challengeVersion` (1) i własną listę
  migracji (`src/core/challengeSave.ts`); `SAVE_VERSION` i migracje meta, runu i misji
  pozostają bez zmian. Brak rekordu oznacza pustą historię. Rekord zepsuty trafia do
  kopii `['corrupt','challenge',…]`, a historia jest pusta; rekord nowszej wersji jest
  chroniony przed zapisem.
- `?daily=1` otwiera ekran historii. `?scene=challenge` uruchamia istniejący
  `RunScene` w wariancie `dailyChallenge`, który rezerwuje dzień przed startem
  i zapisuje wynik z `run_ended` wyłącznie w historii. `RunScreenActions.history`
  udostępnia powrót z podsumowania wyzwania. Próba zachowuje datę startu także
  po północy.

## Prototypy eskorty więźnia i wagonu (S4-03)

Izolowane moduły i sceny debug; system misji, AI wrogów, zapis i fizyka bez zmian.
Szczegóły i koszt: `docs/systems/prototypes-s4-03.md`.

- `src/world/escortNpc.ts`: `new EscortNpc(start, evacuation, nav: EscortNavigation, params)`;
  `step(dt, playerFeet, goal?)`, `free()`, `setHp(n)`, `teleport(x, z, y?)`, `snapshot()`.
  `EscortNavigation` to wycinek `ArenaNavigation` (`next`, `path`). Stany: `waiting`, `following`,
  `holding`, `evacuated`, `dead`.
- `src/world/railPayload.ts`: `new RailPayload(route, stops, params, { reinforce(wave, stopId) })`;
  `step(dt, { player, hostiles, pending? })`, `skip()`, `setHp(n)`, `poseAt(distanceM)`,
  `snapshot()`. Statusy: `waitingPlayer`, `moving`, `contested`, `holding`, `arrived`, `destroyed`.
- `src/world/prototypes.ts`: schematy zod i loadery `loadEscortTest`, `loadPayloadTest` oraz dane
  `escortTest`, `payloadTest` z `src/data/prototypes/`.
- Liczby: `tuning.prototypes.escort` i `tuning.prototypes.payload`; teksty HUD:
  `src/data/ui/prototypes.pl.json`.
- Sceny: `?scene=escort-test` i `?scene=payload-test` (`room=<id>` podmienia pokój z `arena`).
  Komendy: `escort free|tp <x> <z>|status|hp <n>`, `payload status|skip|hp <n>`. Zapytania
  `query('escort')`, `query('escortPath')`, `query('payload')`.
- `RoomScene`: pola `ctx`, `rapier`, `world`, `entities`, `damage`, `hurtboxes`, `manager`, `player`,
  `root`, `navigation`, `disposed` oraz metody `spawnEnemy` i `aliveEnemies` są `protected`
  (podklasy prototypów); zachowanie bez zmian. `roomTestRun(room, params)` w `roomTest.ts` buduje
  `RunState` pokoju testowego z parametrów URL.
- Cele (więzień, wagon) to encje drużyny `neutral` z `Health` i colliderem w grupie
  `CollisionGroup.Player` o filtrze tylko `EnemyProjectile`: trafiają je wyłącznie pociski wrogów.

## Pojmanie w misji liniowej (M09)

`subdue { id, label, targetName, hpFraction, neutralizeWith, timeLimitS }` wymaga
`level` i jednego spotkania `bossFor`, z jednym wrogiem typu boss. `neutralizeWith`
wskazuje późniejszy `interact` zależny od tego celu. Host kończy `subdue` przy
progu HP, a `MissionObjectives` odlicza `timeLimitS` do ukończenia interakcji;
upływ czasu ustawia `failed` (porażka próby, bez nagród).

Lokalny `SubdueMissionRoom` dekoruje `Health.apply` konkretnego bossa, zachowując
jego redukcje i progi faz, ale ograniczając końcowe obrażenia do `hpFraction`.
Po przełamaniu dekorator `Enemy.step` zatrzymuje AI w stanie `stunned` i aktualizuje
pozycję opaski na rzeczywiste stopy celu. Nie zmienia prototypów ani innych wrogów.
`enemy_killed` celu oznacza porażkę, nigdy ukończenie spotkania. Dopiero opaska
kończy spotkanie. `query('subdue')` zwraca `id`, `hp`, `maxHp`, `subdued`,
`captured` i `position` celu.
Niedokończone pojmanie po odrodzeniu/wczytaniu cofa się do pojedynku; ukończona
opaska pozostaje zapisana. Brak zmiany formatu zapisu i wspólnych zdarzeń.

## Podpis paska obrony

Opcjonalne `defend.progressLabel` i `defend.pausedLabel` zastępują w panelu celów
domyślne „Transfer” i „TRANSFER WSTRZYMANY — wróć do strefy”
(`src/data/ui/missionDialogue.pl.json`). M15 używa ich dla ewakuacji kamertonów
i czyszczenia terminala Bajta.

## Progi kontrolne transferu M10

Opcjonalne `defend.checkpoints: number[]` zawiera rosnące, unikalne ułamki
postępu w zakresie (0, 1). Wyjście z promienia obrony cofa transfer do ostatniego
osiągniętego progu (lub 0), zachowując podłączenie nośnika. Bez tego pola transfer
jedynie pauzuje. Ponowne przekroczenie progu fali zgłasza ten sam klucz posiłków;
host poziomu nie powiela aktywnych ani ukończonych spotkań. Śmierć i przeładowanie
zachowują dotychczasowy reset nieukończonego celu, bez zmiany formatu zapisu.

## Sojusznicy

System: `docs/systems/allies.md`. Kod: `src/allies/`, dane `src/data/allies/*.json`.

### Zdarzenia (`GameEvents`)

`ally` to id definicji, `id` to encja (drużyna `neutral`, rodzaj `ally:<id>`).

| Zdarzenie        | Ładunek                                                              | Kiedy                                             |
| ---------------- | -------------------------------------------------------------------- | ------------------------------------------------- |
| `ally_spawned`   | `{ id, ally }`                                                       | sojusznik dołączył do drużyny                     |
| `ally_state`     | `{ id, ally, from, to }`                                             | zmiana stanu maszyny (`AllyState`)                |
| `ally_downed`    | `{ id, ally, source }`                                               | zdrowie 0; `source` to sprawca albo null          |
| `ally_revived`   | `{ id, ally, by: 'player' \| 'checkpoint' \| 'debug' }`              | sojusznik wstał                                   |
| `ally_evacuated` | `{ id, ally }`                                                       | nikt nie podniósł przez `downedTimeoutS`          |
| `ally_bark`      | `{ id, ally, kind, text }`                                           | kwestia: `contact`, `reload`, `downed`, `revived`, `objective`, `orderFocus`, `orderMove`, `orderFollow`, `orderCover` |
| `ally_order`     | `{ order: 'follow' \| 'hold' \| 'cover' } albo { order: 'move', point: Vec3 } albo { order: 'focus', targetId: EntityId }`                                      | zmiana rozkazu drużyny                            |

Zabójstwo sojusznika to zwykłe `enemy_killed` z `killer` = encja sojusznika; obrażenia przechodzą
przez `DamageSystem` (`damage_dealt`, `health_changed`).

### Wejście

Akcja `squadCommand` (domyślnie `KeyT`) wydaje kontekstowy rozkaz drużyny według promienia kamery. Podnoszenie powalonego używa
akcji `power2` (klawisz interakcji); gdy powalony jest w zasięgu, moc 2 nie dostaje tego klawisza.

### Wybór celów — `src/allies/targeting.ts`

```ts
selectHostileTarget(from, candidates: HostileCandidate[], { allyBias, stickyBias, currentId? })
  : HostileCandidate | null; // cel wroga: gracz ×1, sojusznik ×allyBias, bieżący cel ×stickyBias
selectAllyTarget(from, candidates: AllyTargetCandidate[], { rangeM, attackerBias, stickyBias, currentId?, focusId?, focusRangeScale? }, visible)
  : AllyTargetCandidate | null; // cel sojusznika: najbliższy widoczny w zasięgu
```

`EnemyDependencies.getTargetFor?(enemy: { id: EntityId | null; position: Vec3 })` — gdy scena je
poda, `EnemyManager` daje każdemu wrogowi własne `getTarget` (cel z drużyny gracza). `getTarget`
bez argumentu zostaje dla dyrektora i `targetForward`.

### Drużyna — `src/allies/squad.ts`

`new AllySquad(host: SquadHost)` — `host` podaje `ctx`, Rapiera, `entities`, `damage`, `hurtboxes`,
`projectiles`, `navigation()`, `leader()` (gracz: id, stopy, yaw, czy żyje) i `hostiles(includeUnalerted?)`.

```ts
add(id: string, feet: Vec3, hp?: number): Ally | null;   remove(id: string): boolean;
join(id: string, hp?: number): Ally | null;  // przy graczu; hp 0 = powalony (stan z zapisu runu)
exportState(): { id: string; hp: number }[]; // do zapisu runu; powalony ma hp 0
dismiss(): void;                             // usuwa całą drużynę (reset areny)
step(dt: number, reviveHeld: boolean): void;
issue(command: SquadOrder): void; // payload ally_order; query('squadOrder') zwraca ten sam kształt
setOrder(order: 'follow' | 'hold'): void; toggleOrder(): 'follow' | 'hold'; // zgodność z poprzednim API
reviveCandidate(): Ally | null;             knockDown(id): boolean;   revive(id, by?): boolean;
restore(at?: Vec3): void;                   bark(kind: AllyBark): void;
targetFor(enemy, player | null): { id; position; yaw? } | null;
snapshots(): AllySnapshot[];                forEachPose(cb): void;    registerCommands(register): void;
```

### RoomScene

- `RoomSceneOptions.allies?: LevelAlly[]`; bez niego scena czyta `allies` z układu.
- `RoomSceneOptions.expectedEnemies?: readonly string[]` podaje wrogów spoza fal pokoju (spotkania misji),
  żeby rozgrzewka objęła ich modele.
- `addAlly(id, spawn)`, `allyDependencyDone(kind, id)`, `restoreAllies(position?)`, `allySnapshots()`.
- `resetLevelCombat` stawia drużynę przy checkpoincie; `wave_cleared` przywraca ewakuowanych.
- Zapytania: `allies`, `allyKills`, `squadOrder`. Komendy: `ally spawn|down|revive|hold|follow|cover|focus <enemyId lub nearest>|move <x> <z>|status`.

### Drużyna w runie, trybach i na arenie — `src/allies/roster.ts`

- `allySchema.unlock?: { mission: string }` — sojusznik dostępny po ukończeniu misji kampanii
  (`campaign.completed`); bez pola dostępny od początku.
- `SquadMemberState { id, hp }` — stan członka w zapisie runu (`hp` 0 = powalony).
  `RunState` (`CheckpointRunState`) ma opcjonalne `squad?: SquadMemberState[]`; stare zapisy bez pola
  są poprawne (bez podbijania `saveVersion`).
- `NewRunOptions.squad?: string[]`, `RoomExportState.squad?`; `RunManager.completeRoom` zapisuje
  stan drużyny z pokoju, `RunManager.heal` leczy ją tym samym ułamkiem co gracza (sklep, odpoczynek).
- Parametr URL `squad=nadia,szron` dla `?scene=run` (także `mode=`) i `?scene=arena`: sprawdzany
  przez `sanitizeSquad` (odblokowani, bez powtórzeń, najwyżej `tuning.allies.maxPicked`; w trybie
  debug odblokowanie jest pomijane). Misje liniowe ignorują go (mają drużynę w danych poziomu).
- Pomocniki: `unlockedAllyIds`, `isAllyUnlocked`, `squadCountScale`, `scaleWavesForSquad`,
  `squadHealthModifiers`, `healSquad`, `squadOf(run)`.
- `src/allies/squadPresenter.ts`: `SquadPresenter` (widoki + HUD dla scen walki),
  `buildFloorNavigation`, `withoutAction`. `BuildSelect.onSelect(loadoutId, bladeId?, squad?)`
  dostaje trzeci argument tylko gdy gracz wybrał drużynę; `setCompleted`, `setSquad`.
- Zapytania areny: `allies`, `allyKills`, `squadOrder`, `squadPicks`; komendy `ally ...` także na arenie.

### Poziomy liniowe — `src/world/levelSchema.ts`

`allies?: { id: string; spawn: Vec3; joinAfter?: { kind: 'objective' | 'encounter'; id: string } }[]`
— `id` z `src/data/allies` (unikalne), `spawn` to stopy (sprawdzana osiągalność), `joinAfter`
musi wskazywać istniejący cel albo spotkanie. Zależność `encounter` zgłasza host misji przez
`RoomScene.allyDependencyDone('encounter', id)`.

## Audyt map

`auditMap(map, { mapId? })` w `src/world/mapAudit.ts` odczytuje geometrię układu i zwraca znaleziska z polami `mapId, rule, severity, path, message, position`. Pozycja jest podana w metrach świata. Dla klasycznej areny bez pola `id` identyfikator to `arena`.

Scena debug `?scene=map-audit&map=<id>&debug=1` udostępnia przez `__neoryder.query('auditViews')` nazwy ujęć, a przez `__neoryder.command('audit view <nazwa>')` przełącza kamerę. Symulacja stoi podczas inspekcji.

## Fundamenty wnętrz runu

`ArenaNavigation.path(start, goal)` dostarcza trasę po gruncie lub powierzchniach `walkable`.
`reachable(start, goal)` odpowiada tak samo jak `path(...).length > 0`, ale z raz policzonych spójnych
obszarów, więc nadaje się do sprawdzania wielu celów w jednym kroku (wybór kryjówki cywila).
Pokój z `arena` przekazuje reżyserowi fal opcjonalne `WaveDirectorDeps.selectSpawn(points, minDistance, rng)`.
Przy niepustej liście reżyser zawsze wybiera punkt w tym samym wywołaniu. Selektor pokoju preferuje osłonę i długość trasy, a w ostateczności losuje według odległości poziomej. Pusta lista daje `null`.
Pokój ustawia opcjonalne `Enemy.routeToPlayer` w zwykłym starciu z nawigacją, aby wróg kontynuował marsz do pośredniego węzła (`moveGoalFinal === false`) także po wykryciu celu. W pokojach bez nawigacji pole pozostaje nieustawione.
Tryby z celami nadal wybierają punkty własnym selektorem.

W danych pokoju blok może mieć `ceiling: true`, światło `cone: true`, a decal `tint` w formacie `#RRGGBB`.
Profil pogody może podać `lighting` z natężeniami `hemiIntensity`, `keyIntensity` i przełącznikiem `panoramaEnabled`.

## Wykrywanie w spotkaniach

Misja liniowa zapamiętuje zgłoszone grupy w `raisedAlarms` checkpointu. Zależność `after.kind = alarm` wskazuje grupę starcia stealth. `bonuses[].until` wskazuje cel kończący ocenę ciszy. Radio obsługuje `alarm:<grupa>` i `bonus:<id>:done`. Opcjonalne `radio[].beforeObjective` ogranicza kwestię do czasu ukończenia wskazanego celu. `patrols[].enemy` wiąże stanowisko i pierwszy punkt trasy z archetypem. `StealthSpawn.reportedAt` odtwarza ogłoszony alarm przy tworzeniu grupy bez ponownej emisji zdarzenia. Pole `defend.raiseAlarm.atProgress` jest ułamkiem od 0 do 1 z dokładnością do procentu.

Opcjonalne `encounters[].stealth` przyjmuje `alarmGroup` (domyślnie id spotkania), `visionRangeM`, pełny kąt `visionAngleDeg` oraz listę `patrols`. Trasy przydzielane są kolejno przy udanym spawnie. Patrol ma `points: Vec3[]`, `mode: 'loop' | 'pingpong'` i opcjonalny postój `waitS`.

`alarm_raised { groupId: string }` oznacza pierwsze zakończone zgłoszenie grupy. Subskrybenci widzą już zaalarmowanych strażników. Zabicie zgłaszającego przed końcem opóźnienia anuluje jego zgłoszenie. Cicha likwidacja emituje standardowe `execute_performed`.

## Windy pokojowe

`RoomDefinition.elevators?` opisuje kabiny i przystanki. Indeksy przystanków zaczynają się od zera, a `y` oznacza wysokość stóp. Panele i nawigacja wywołują tę samą operację `request(stop)`. Stan kabiny i kolejka zawierają wyłącznie dane JSON. W stałym kroku pokój najpierw wyznacza ruch kabiny, następnie kontrolery dodają pionowe przesunięcie podpierającej je podłogi i na końcu wykonuje krok świata Rapiera.

EventBus publikuje `elevatorCalled { id, stop }` przy przyjęciu żądania, `elevatorDeparted { id, from, to }` przy rozpoczęciu jazdy, `elevatorArrived { id, stop }` po wyrównaniu podłogi i `elevatorDoors { id, stop, opening }` przy rozpoczęciu ruchu drzwi. Graf powierzchni udostępnia przejazd z id windy oraz indeksami wejścia i wyjścia. AI może osobno zapytać o trasę pieszą po przekroczeniu czasu oczekiwania.

`Elevator.step(dt, doorwayOccupied, holdOpen)`: `holdOpen` zgłasza pasażera w kabinie — przy pustej kolejce drzwi zostają otwarte. `ElevatorCabin.hold()` zamraża interpolację w kroku bez upływu czasu, `holds(feet)` sprawdza obrys kabiny. `PlayerState.platformDy?` niesie pionowe przesunięcie z jazdy na platformie w ostatnim kroku (kamera odejmuje je w filtrze schodów). `elevatorKit(model)` i `isElevatorPortalDecor(decor, elevators)` z `elevatorSchema.ts` opisują zestaw modeli `<prefiks>_elevator_cab|shaft_door|call_panel`.

## Skiny broni

`skinOf(weaponId)` zwraca id skina w wyposażeniu lub undefined dla fabrycznego wyglądu. `applyWeaponSkin(root, skin | null)` zmienia materiały korpusu lub przywraca oryginały. `reward.unlocks?: string[]` przyznaje trwałe identyfikatory odblokowań wraz z naszywką.

`ownedSkins(meta, weaponId)` zwraca pasujące, posiadane definicje. `skinSource(skinId)` wskazuje ofertę sklepu, naszywkę albo brak źródła. `equipSkin(meta, weaponId, skinId | null)` zwraca nowy `LoadoutChoice` do przekazania do `MetaManager.setLoadout`. Przymiarka w warsztacie korzysta bezpośrednio z renderera i nie zapisuje zmiany wyposażenia.

## Chimera

Snapshot wroga udostępnia widokowi tryb ruchu `chimeraMode` (skradanie, sprint, dezorientacja) i wariant ciosu `claw`. AI wybiera pobliskie cele z `getNeighbors()` według listy typów Kurogane z danych. Dostęp do sojuszniczych hurtboksów i tag `#friendly_fire` dotyczą wyłącznie zamachu na wybraną jednostkę.

## Kosmetyczne set pieces pokoju i kryjówki

`RoomDefinition.setPieces` i `HubLayout.setPieces` przyjmują tablicę wariantów rozróżnianych przez `kind`. Wspólny schemat to `setPieceSchema` w `world/dressingSchema.ts`.

| kind | Pozycja i wymiary w metrach | Pozostałe pola |
| --- | --- | --- |
| `departureBoard` | `position` w środku tablicy, `size: {w,h}` | opcjonalne `rows: string[]` i `yaw` w radianach, przód +Z |
| `lightShaft` | `position` na środku górnej krawędzi, `size: {x,y,z}` do podłogi | `color` (#fff1d6 lub #3d7bff), dodatnie `intensity` |
| `waterSurface` | `position` w środku lustra, `size: {x,z}` | opcjonalne `drips: Vec3[]` we współrzędnych świata, rzutowane na taflę; `shoreM` (nieregularny brzeg), `reflectBox: {min,max}` (odbicia wnętrza), `tint: #rrggbb` (barwa podświetlonej wody w niecce, siła `tuning.setPieces.waterTintGlow`; bez niej tafla jest prawie czarna), `round` (tafla eliptyczna wpisana w `size`) |
| `fusionReactor` | `position` na środku podstawy | opcjonalne `yaw` i `scale` |
| `shuttle` | `position` i `to`: końce szyny | `model`, `periodS` (tam i z powrotem), opcjonalne `yaw`, `scale`, `holdShare`, `stops`, `phase`; ruchoma bryła pocisków (`src/world/shuttles.ts`), wyłączana przez `blocksBullets: false` |
| `voiceScreen` | `position` w środku ekranu, `size: {w,h}` (proporcje 3,2 : 1) | opcjonalne `yaw`, przód +Z; `speaker`: `wieszcz` (domyślnie, tekst z `src/data/ui/modelVoice.pl.json`) albo `guide` (przewodnik audio muzeum, `museumGuide.pl.json`, wygląd tabliczki); jeden głos na mapę |

Blok kryjówki przyjmuje `rotation: Vec3` (kąty Eulera XYZ w radianach). Obrót działa wokół środka bloku na model, bryłę zastępczą i kolizję. Starsze `yaw` to dodatkowy obrót samego modelu wokół lokalnej osi Y. Znacznik `ceiling` przypisuje geometrię do grupy audytu `room-ceilings`. Poza poziomem wejścia pozycje i trasy stojących NPC wymagają poziomej podpory `walkable: true`.

### Reaktor fuzyjny

`RoomDefinition.setPieces?: { kind: 'fusionReactor'; position: Vec3;
yaw?: number; scale?: number }[]`: współrzędne podstawy w metrach, obrót Y
w radianach, dodatnia skala (domyślnie 1). Pole nie tworzy kolizji ani stanu
symulacji; podstawę zabezpieczają bloki generatora mapy.

`FusionReactor` (`src/render/fusionReactor.ts`): konstruktor przyjmuje definicję,
`root: Group`, `lightDefs: CityLightDef[]`, `update(timeS, flashes?)`,
`dispose()`. Czas absolutny pochodzi wyłącznie z renderu; ten sam czas i tuning
dają ten sam stan. `CityDressing` tworzy i zwalnia reaktory, dodaje ich światła
do wspólnej puli `CityLights` (bez zwiększenia limitu) i aktualizuje emisję.
`AudioSystem.setFusionReactors(positions | null)` ustawia niezależne od pogody,
proceduralne źródła buczenia; wspólny kontekst, master/SFX, pauza i odblokowanie
audio pozostają w `AudioSystem`. Źródła mają tłumienie i panoramę względem słuchacza.

## Nadajnik (M11)

Cel liniowy `uplink` ma konsolę, trzy nazwane węzły, czas startu i naprawy,
czas transmisji, okres ochronny i limit jednoczesnej awarii. Symulacja
`Uplink` przyjmuje pozycję, stan przytrzymania i krok czasu, a przez
`damage(nodeId, amount)` przyjmuje trafienia. Zgłasza standardowe sygnały
celu i `uplink:<nodeId>:down|up`. Spotkania posiłków używają kluczy
`<cel>:<indeks>`. Pole `interact.optional` wyłącza cel z wymaganej kolejności.
Premie `objectiveDone` i `uplinkStable` przyznają NOX.

| Pole celu `uplink` | Znaczenie |
| --- | --- |
| `position`, `holdS`, `unlockAfter` | Pozycja konsoli, czas ciągłego przytrzymania i wymagane cele. |
| `nodes` | Dokładnie trzy obiekty z unikalnym `id`, etykietą `label` i pozycją `position`. |
| `durationS`, `repairHoldS`, `failAllDownS` | Czas transmisji z trzema węzłami, czas naprawy i granica przeciążenia. |
| `graceS`, `bufferObjective?`, `bufferBonusS?` | Czas wolny od fal oraz jego jednorazowe wydłużenie za bufor ukończony przed startem. Przesył działa w okresie ochronnym. |
| `waves?`, `checkpoints?` | Wpisy `{atProgress, wave}` i rosnące ułamki postępu. Spotkania na tym samym progu mogą mieć różne pozycje i wysokości spawnu. |

`objective:<id>:progress:0…100` sygnalizuje kolejne całkowite procenty.
Przy pierwszym wyłączeniu host zgłasza też `uplink:*:down` do radia i wskazówek.
Premia `objectiveDone` sprawdza opcjonalny `objective` w chwili ukończenia
`until`. Premia `uplinkStable` przepada po przekroczeniu `maxDown` równoczesnych
awarii wskazanego nadajnika. Obie korzystają z `reward: { data }`.

## Okno procedur i niecki

Misja liniowa może deklarować `countdown` z polami `id, label, startOn, stopOn, limitS, warnAtS`. Symulacja wysyła `countdown:<id>:started|stopped|<sekundy>`. Punkt kontrolny opcjonalnie przechowuje `{ id, running, remainingS }`. Poziom może wymusić stałe zasilanie wybranych torów przez `continuousLasers`. Interakcja `disablesHazards` odcina wskazane lasery i pola, także przy zasilaniu ciągłym. Niecka `flood` udostępnia wysokość płynu i liczbę wejść gracza. Premia `noHazardContact` sprawdza wskazane niecki do ukończenia celu `until`.

## Akord dr Lind

Boss tworzony ze światem Rapiera sam instaluje `Boss.lindArena` dla Lind. Po spawnie pokój przypisuje punkty wyrzutu nad rekwizytami do `boss.lindArena.debrisAnchors`. Raycast `covered(from, to)` bada geometrię świata. `moveTarget(id, delta, pinned?)` wykonuje test ruchu kapsuły i zwraca informację o kontakcie z przeszkodą. Podczas odrzutu dodaje przemieszczenie do kroku kontrolera, a podczas lewitacji przejmuje położenie kapsuły. `dropTarget` wyszukuje podłogę, a `endHold` usuwa podparcie także przy przerwaniu chwytu.

Pchnięcie przekazuje kierunek i impuls przez `DamageInfo.dir/knockback`. Scena może odczytać `Boss.holdingTarget`, aby wstrzymać wejście ruchu na czas chwytu. Boczny unik korzysta ze zdarzenia `dash_used`. Pokonanie emituje standardowe `enemy_killed`, które scena pokoju bossa tłumaczy na `boss:defeated`.

`BossArenaFx` respektuje `deathStyle: 'collapse'`. Przy integracji z pokojem korzystającym z `EnemyShatter` ten sam warunek musi objąć odłamki zwykłych wrogów. Ten odbiorca obsługuje zarówno śmiertelne `damage_dealt`, jak i `enemy_killed`. Scena `boss-test` używa wyłącznie efektu śmierci z `BossArenaFx`.

## Wygaszanie stanowisk

Cel liniowy `shutdown` przyjmuje pozycję, czasy `holdS`, `stabilizeS`, `interruptS`, `suppressS`, promienie `interruptRadiusM`, `suppressRadiusM`, ułamek `interruptPenalty`, zależności i opcjonalne progi fal. Zgłasza `objective:<id>:started|interrupted|done`. Przerwanie przekreśla premię `noInterrupt` dla wskazanych konsol. Poziom przekazuje bossowi punkty `debrisAnchors`.

Opcjonalne `shutdown.capsules` zawiera pozycje lampek przy skroniach więźniów. Wartość `shutdownInterruptions` checkpointu liczy przejęcia według id stanowiska. Kwestie Lind w JSON mają `speaker: "lind"`. Przy ładowaniu schematu wspólne słowniki prezentacji otrzymują podpis „Dr Agata Lind” i inicjały „AL”. Karta radia i odprawy zachowuje identyfikator `lind` także po podziale dłuższej kwestii na strony.

## M14 — tablet dowódcy

Cel `pickup` przyjmuje opcjonalne pola `dropAtKill`, `wipeS` i `bonusWithinS`. Śmierć bossa wskazanego przez `spawnAfter` przekazuje pozycję do symulacji celów. Checkpoint przechowuje pole `wipe` z ID, pozycją i czasem od upuszczenia. Upłynięcie limitu kończy misję komunikatem „Tablet wyczyszczony”. Premia `pickupWithin` porównuje czas podniesienia z progiem `withinS` włącznie.

Opcjonalne `encounter.deployment` przypisuje archetypowi listę stanowisk startowych ze współrzędną stóp. Kolejne udane spawny tego archetypu zajmują kolejne stanowiska cyklicznie. Pole `bossFor` wskazuje ID celu misji. Definicja fali określa archetyp bossa. Pole `until` w danych NPC kryjówki ukrywa postać po ukończeniu wskazanej misji.

## M15 — obrona Kamiennej

Opcjonalne `killBoss.timeoutS` kończy aktywny cel także po upływie limitu. Spotkanie z `bossFor` może zakończyć go wcześniej. `countdown.completeOnExpiry` wskazuje cel zaliczany po wyzerowaniu zegara. Spotkanie z `repeatUntil` powtarza ostatnią falę do ukończenia wskazanego celu. Pole `untilObjective` zatrzymuje posiłki po etapie, a `hackerTarget` wskazuje broniony terminal. Terminal ma hurtbox, a `missions.kamienna.terminalHp/terminalDamageScale` określają jego zdrowie i mnożnik trafień hakerów. Próg połowy HP wysyła `terminal:half`. Zniszczenie ponawia checkpoint z pełnym HP. `level.floodFinale` określa cel wyzwalający powódź, środek dna, końcową rzędną świata `surfaceY` (powyżej dna) i rozmiar zalewanej strefy w osiach XZ. Checkpoint przechowuje `floodElapsedS` w sekundach. Kryjówka filtruje także ognie i elementy `setPieces` według pól kampanii `after` i `until`.

## M16 — eskorta i alarm piętra

Każda grupa wykrycia uruchamia własne posiłki. Flaga alarmu eskorty wymaga podniesionej grupy i aktywnego spotkania tej grupy. Grodzie otwierają się, gdy zginie ostatni z aktualnych oddziałów.

Opcjonalne `level.escort` podaje `id`, `label`, pozycje stóp `start`, `hideSpots[]`, `station` i zależność `startAfter?`. Scena przekazuje gotowość eskorty do `MissionObjectives.canComplete`. Cele `reach`, `defend` i `exit` mogą wymagać eskorty przez `withEscort`. Opcjonalne `yaw` celu `exit` (radiany) obraca ramę wyjścia przodem do nadchodzącego gracza; bez niego rama patrzy ku +Z. Cel `reach` bez `timeLimitS` czeka na gracza bez odliczania. Checkpoint misji może przechować stan eskorty.

Zależność od alarmu akceptuje dodatkowe grupy w `anyOf`. Wystarczy wykrycie przez jedną z wymienionych grup. Zależność dotyczy także posiłków uruchamianych progiem obrony. `noAlarm.alarmGroup` przyjmuje identyfikator albo niepustą listę. Wpis radia z `unlessAlarm: true` wymaga pustej historii alarmów. `stealth.visibleCone` oznacza widoczne pole skanu dronów patrolu.

Grodzie M16 mają opcjonalne `closedDuringAlso` wskazujące drugie, niezależne spotkanie. Eskorta używa pary punktów `gateExits` po zachodniej i wschodniej stronie i pola `stationScreen` z pozycją i kątem monitora pobierania. Opcjonalne `displayPanels[]` definiują stałe powierzchnie świetlne przez `position`, `size`, `yaw` i `color`. Są scalane materiałami, nie dodają kolizji ani świateł punktowych. Radio `alarm:first` reaguje na pierwszy alarm przejścia.

### Grupy celów i zasilanie poziomu

Cel z `parallel: true` pomija warunek kolejności listy. Nadal obowiązują `unlockAfter` i `level.objectiveAfter`. HUD może pokazać razem dostępne cele równoległe. Interakcja z `prop: "lever"` obraca rączkę zgodnie z postępem. Jej opcjonalne `yaw` jest kątem montażu w radianach.

Po zaliczeniu celu z `group`, `MissionObjectives` emituje `group:<id>:<n>`. Liczbę `n` wyznacza z ukończonych celów, również po wczytaniu zapisu. `countdown.startOn` i `stopOn` przyjmują wyzwalacz. Dotychczasowe `stopOn` z samym id celu nadal zatrzymuje zegar po jego ukończeniu. `bonuses[].kind = "countdownRemaining"` wskazuje zegar przez `countdown` i porównuje zachowane sekundy z progiem `minS` w chwili zatrzymania.

Punkt kontrolny z `onSignal` zapisuje się przy wskazanym zdarzeniu. W M17 po każdej szynie zapis obejmuje cele, spotkania, premie, czas i stan `blackout`. Zaliczone równoległe cele mogą występować w dowolnej kolejności. Cele sekwencyjne nadal wymagają ukończenia wcześniejszych celów obowiązkowych. Przy wygaśnięciu przeciążenia `retryFromStart` podaje komunikat porażki, a misja zapisuje początkowy checkpoint z trzema czynnymi szynami i nieuruchomionym zegarem.

`radio[].whileCountdown` porównuje wartość logiczną ze stanem pracy zegara. `firstStation` oznacza pierwsze wejście do dowolnej hali podstacji. Pole elektryczne z `activeWhile: "countdown"` działa podczas odliczania, o ile cel interakcji nie odciął go przez `disablesHazards`.

`level.staticBatching` włącza scalanie statyki po inicjalizacji pokoju. Sygnał `level.blackoutOn` uruchamia wygaszanie świateł i paneli z `grid: true`. Opcjonalne `band` (0–2) opóźnia zanik kolejnych pasm panoramy.

`AudioSystem.prepareAmbience()` przygotowuje kontekst i bufory aktualnie zarejestrowanych źródeł podczas wczytywania. Nie uruchamia odtwarzania.

Pole poziomu `ambience` zawiera źródła przestrzenne zgodne z `AmbienceSource`. Misja rejestruje je w AudioSystem przy inicjalizacji i zwalnia przy opuszczeniu poziomu.

Scena misji emituje `mission_audio: { palette: { calm, combat, boss, stealth }, stealth: boolean }` po inicjalizacji i przy zmianie fazy skradania. Wartości palety są identyfikatorami pętli. Alarm kończy skradanie i podtrzymuje muzykę walki. Załadowanie innej sceny przywraca domyślną paletę.

`MissionRadio` powiadamia scenę o wyświetleniu i zdjęciu kwestii przez callback. Scena publikuje `radio_line: { speaker: string, channel: 'radio' | 'squad' | 'local', phase: 'open' | 'close' }`. SFX dobiera sygnał kanału, a muzyka ścisza się na czas wyświetlania.

Cele obsługują `availableWhileGroup: { group, count }`. Premia `objectiveDone` może wskazać `countdown` oraz `addsCountdownS`. Misja dolicza czas raz przy zdobyciu premii. Pole `countdown.onExpiry.resetTo` wskazuje początkowy checkpoint próby. Śmierć przy biegnącym zegarze zachowuje mniejszy z czasów checkpointu i chwili śmierci.

W poziomie z zaciemnieniem `displayPanels[].beaconHz` oznacza częstotliwość pulsowania kuli ostrzegawczej, a `label` zamienia panel w szyld z tekstem. Pola `size`, `position`, `yaw` i `color` definiują wymiary, umiejscowienie i barwę. Szyldy i lampy ostrzegawcze M17 mają `grid: false`.

Dekoracja GLB z `grid: true` i opcjonalnym `tint` ma własne materiały emisyjne. Zaciemnienie wygasza nadruk ekranu i świetlne elementy obudowy razem z lampami sieci.

### Chór i przekaźnik (M18)

W M18 `sightScreenBlocks` wskazuje indeksy pionowych, nieobróconych płyt w `blocks`. Widok może odrzucić statyczną siatkę, jeśli cała jej obwiednia rzutuje się na płytę z pozycji kamery.

Poziom z `blackoutAtStart: true` od pierwszej klatki używa wygaszonej sieci. Pole `chorusRelay` podaje pozycje rdzenia i emitera, identyfikatory celów pojmania i zniszczenia oraz trzech wzmacniaczy. Zsynchronizowane spotkanie podaje `chorus: { periodS, windowS, periodSIfBonus? }`. Opcjonalna zależność AI `attackGate?(id: EntityId, leadS: number): boolean` dopuszcza wejście w zapowiedź, jeśli po `leadS` jej koniec wypada w oknie pulsu. `onAttackStart?(id)` zgłasza początek wymachu lub salwy przed obsługą trafienia. `Assaulter.resetCombat()` usuwa hitbox i zwalnia token.

EventBus publikuje `chorus:warning` pół okresu przed uderzeniem i `chorus:pulse` na jego początku (oba z polem `ids: EntityId[]`). Zniszczenie odsłoniętego rdzenia publikuje `chorus:off` z pustym obiektem. Premia `parriesOnPulse` przyznaje nagrodę po `count` parowaniach Kuriera przeciw uczestnikom, którzy rozpoczęli atak w bieżącym takcie. Pocisk identyfikuje strzelca przez `parry_success.attacker`. Rejestr `projectile_spawned` wiąże też identyfikator pocisku z salwą i wygasa na kolejnym pulsie.

Premia `allObjectives` wymaga wykonania wszystkich celów z `objectives` przed pierwszym wejściem do sekcji `beforeSection`. Stan punktu kontrolnego obejmuje fazę i okres zegara, liczbę parowań, ostrzeżenie dla gracza i wynik premii. Odtworzenie punktu przed placem rozpoczyna walkę z Tymonem od początku. Punkt zapisany po zniszczeniu rdzenia wznawia eskortę z wyłączonym Chórem.

## Metro

`RoomDefinition.metro?` (`src/world/metroSchema.ts`): `model`, `floorY`, `stopX`, `approachM`, `tracks[] { id, destination, accent, z, direction, firstStopS }`, `boards[] { track, position, yaw, size }`. Stan składu to czysta funkcja `metroState(def, track, timeS, tuning.metro)`.

EventBus: `metroApproaching`, `metroArrived`, `metroDoorsClosing`, `metroDeparted` `{ id, point }` oraz `metroEjected { id }`, gdy zamykane drzwi odstawiają gracza na peron. `query('metro')` zwraca `{ timeS, trains }` albo `null`.

## Otwarte windy Masztu

Windę z `open` prowadzi misja, a `rails` wskazuje boki z barierką. `speedMS` oznacza metry na sekundę. Podłoga pozostaje kinematycznym ciałem kabiny. Sterownik `MissionLift` przyjmuje czas symulacji i oddaje wysokość stóp pasażerów. Zatrzymanie napędu zachowuje postęp. `lift:progress { id, percent }` zgłasza osiągnięcie progu desantu jeden raz, także gdy kabina po zerwaniu ponownie mija tę wysokość. `lift:snap { id }` i odpowiadający mu sygnał radiowy `lift:w3:snap` oznaczają początek opadania platformy.

Opcjonalny argument `wind` w kroku pokoju i gracza przekazuje poziome składowe prędkości `x` i `z` w m/s oraz mnożnik `groundFraction` dla ruchu po ziemi. Skok i dash korzystają z pełnej prędkości wiatru. Przesunięcie korzysta z czasu gracza po hitstopie. Otwarta winda wskazuje kodownik i górny przystanek przez `objectives.code` i `objectives.ride`. Premia `liftIntegrity.lifts` wymienia platformy. Pola `towerSnipers.encounter` i `until` wskazują spotkanie i cel rozliczający premię. Opcjonalne `waitForExitRadio` opóźnia podsumowanie do zakończenia ostatniej karty radia, najdłużej o `tuning.missions.exitRadioMaxWaitS` (12 s), żeby zaległa kolejka nie blokowała końca misji. Pole `displayPanels[].gain` skaluje jasność emisji.

## Ekwipunek warsztatu i strzelnicy

W walce `DamageSystem.addOutgoingModifier(source, modifier)` rejestruje mnożnik pojedynczego trafienia. Funkcja otrzymuje cel i opis ciosu po sprawdzeniu obrony, przed odjęciem HP. Zwrócona funkcja usuwa rejestrację. Efekty liczą czas w krokach symulacji.

`ImplantSystem.chainStats(ownerStats)` udostępnia modyfikatory `extraJumps` i `damage` dla przeskoków elektrycznych właściciela. Pierwsze trafienie liczy bazowe obrażenia. Doskoki postaci mają osobną pulę modyfikatorów.

`MetaManager.missionEquipment()` zwraca startowe wyposażenie nowej misji i strzelnicy. Obejmuje loadout, talenty, początkowe implanty oraz poziom zagrożenia. Nowa misja zaczyna z pustą listą implantów.

Warsztat adresuje trzy sloty numerami 1–3. `MetaManager.saveBuild(slot, name)` zapisuje kopię wyboru, `applyBuild(slot)` zwraca listę brakujących odblokowań (pusta oznacza powodzenie), a `deleteBuild(slot)` zwalnia slot. Zapis na dysk wykonuje host warsztatu.

`RangeMeter.record(tS, amount, flags)` przyjmuje dodatnie obrażenia i czas symulacji w sekundach, w kolejności trafień. `snapshot(tS)` podaje DPS z okna (tS − N, tS], najwyższy DPS od resetu, sumę obrażeń, liczbę trafień, udziały krytyków i punktów słabych oraz czas od pierwszego trafienia. `reset()` rozpoczyna nową serię. `ttkTable(dps, enemyIds)` zwraca w kolejności wejściowej wiersze z identyfikatorem wroga i czasem w sekundach.

## R13-Z3 — rozwój sojuszników

Meta przechowuje `allies[id] = { xp, gear }`. Poprzednie zapisy otrzymują pusty słownik. Warsztat i symulacja pobierają statystyki przez `allyStats(definition, progress)`. `MetaManager.buyAllyGear(allyId, gearId)` odblokowuje `allyGear:<gearId>` w `unlocks`. `equipAllyGear(allyId, gearId | null)` sprawdza właściciela, dostępność postaci i zgodność przedmiotu.

`RunSummary.allies?: { id: string; kills: number }[]` trafia do `MetaManager.applyRun`. Tryby rozliczające wyłącznie drużynę wywołują `applyAllyOutcome(members, outcome, attemptId)`. Oba rozliczenia korzystają ze wspólnej reguły XP i historii rozliczonych prób. `SquadMemberState` przenosi między pokojami zdrowie, opcjonalne podwyższone maksimum, zabójstwa, zużycie autostrzykawki i pozostałe czasy odnowienia umiejętności w sekundach (`cooldowns`).

`SquadHost.progress(id)` udostępnia rozwój postaci przy wejściu do sceny. Definicje sojuszników mają dwie pozycje `abilities` z warunkiem, efektem, poziomem i odnowieniem. Użycie emituje kwestię `ally_bark` z kluczem `ability_<id>`. Powrót po autostrzykawce emituje `ally_revived` z `by: 'injector'`. W debug `query('allyProgress')` zwraca słownik z XP, poziomem i wyposażeniem, `query('allyBarrier')` stan tarczy polowej, a `query('allyMarked')` identyfikatory oznaczonych żywych wrogów.

## Rdzenie GEN II

`loadout.cores` przechowuje opcjonalne identyfikatory w slotach `blade` i `power`. Brak wyboru oznacza pusty slot. Sceny przekazują wybór do wspólnego wyposażenia, które stosuje go do `PlasmaBlade.setCore(id)` i `PowerSlots.setCore(id)`. Komenda `core <blade|power> <id|none>` zmienia slot na czas gry w scenie. `query('cores')` zwraca aktualne identyfikatory.

Zdarzenie `power_echo_charge` przekazuje HUD identyfikator gracza `user`, liczbę zapalonych kropek `charge` oraz ich liczbę `total`. Wartość `null` ukrywa wskaźnik po zdjęciu rdzenia. Opcjonalne `echoCharge` w stanie runu i punkcie kontrolnym misji przechowuje liczbę użyć w rozpoczętej serii. Opcjonalne `powerId` w obrażeniach i zdarzeniu zabójstwa wskazuje moc odpowiedzialną za kończące trafienie.

### Wybuchy R15

Tag `#bladeCut` identyfikuje obrażenia cięcia. Pociski obliczają promień z modyfikatorów statystyki właściciela `explosionRadius` na bazie promienia danej eksplozji. Tylko obrażenia fali pocisku mają tag `#explosion`.

### Zlecenia mieszkańców

Definicja z `kind: side` wskazuje mapę przez `level`. Scena pobiera jej wariant przez `levelForMission(mission)`. Kryjówka wywołuje `MetaManager.acceptContract(contact, completed)` podczas rozmowy. Metazapis przechowuje przyjęte i ukończone zlecenia w `sideMissions.accepted` i `sideMissions.completed`.

## R19 — kontrakt trybów

`?scene=mission&mission=<id>&speedrun=1` uruchamia osobną próbę ukończonej misji. `MetaManager.recordSpeedrun(id, s, date)` aktualizuje rekord, historię i nagrody w jednej transakcji meta. Zwraca też `reward` (przyznaną nagrodę lub `null`) oraz `rank` (miejsce tej próby od 1 do 5 lub `null`). `?scene=weekly` używa klucza rankingu `weekly:YYYY-Www`. `MetaManager.claimWeekly(week, wave)` rozlicza cel po ukończeniu fali.

## Bot misji

`MissionScene.query('botView')` zwraca pozycję środka kapsuły, obrót w radianach, HP, widoczne cele strzału, stan celów i fazę misji. Bot przekazuje decyzję do zwykłego `step(dt, input)`. Punkty trasy pochodzą z `missionRoute`.

## Lokalizacja R26

Import domyślny JSON z `src/data` zwraca dane w języku wybranym przy starcie. `src/core/i18n.ts` udostępnia `localize(source, overlay, path)`, `format(template, vars)` i `plural(n, forms)`. Ustawienie `neoryder:lang` jest niezależne od zapisu gry. Parametr `?lang=pl|en` ma pierwszeństwo.
# Żywe zbiorniki oceanarium — run13

Komenda debug `aquarium time <sekundy|live>` ustawia deterministyczny czas
ujęcia albo przywraca animację według zegara prezentacji sceny.

Opcjonalne `RoomDefinition.aquariums: AquariumDefinition[]` opisuje wyłącznie
kosmetykę. Definicja: unikalne `id`, całkowity `seed`, `position` (środek wody),
`size` (dodatnie wymiary AABB), `waterColor`, `sandColor`, `habitatCount`,
`bubbleCount`, `shafts` oraz `shoals`. Kolory: granat, stalowy błękit, morska
zieleń, fiolet, bursztyn i ciepła biel; bez czerwieni, cyanu i magenty.
`substrate: false` pomija piasek i siedlisko w zbiorniku nad szklanym stropem.

Opcjonalne `floorCausticsY` określa wysokość posadzki pod zbiornikiem, na którą
rzucany jest animowany wzór światła. Dekoracja zajmuje rzut poziomy zbiornika.

Ławica: `species` (`shark | ray | school | jelly | turtle | reef | wrasse | angelfish | butterfly`), `count`,
`scale` (promień obwiedni modelu w metrach), `speed` (rad/s), `color`,
`center` (lokalny środek toru względem środka wody), `range` (półosie toru),
`schoolSpread` (rozrzut fazy 0…1), `tailBeatHz`, `tailAmplitude`.
Schemat odrzuca tor, którego `abs(center) + range + scale` wychodzi poza
połowę wymiaru zbiornika. Limit: 8 zbiorników, 12 ławic/zbiornik,
512 osobników/ławicę, 2048 osobników/zbiornik; parametry liczbowe w JSON.

`aquariumPose(tank, shoal, index, timeS)` w `render/aquariumMotion.ts` jest
czystą funkcją pozycji i kierunku. Nie używa zegara globalnego, DOM, Three.js
ani strumienia `Rng` runu. Ziarno zbiornika i czas wyznaczają także deformacje.
`AquariumView(parent, definitions)` tworzy instancje modeli proceduralnych,
siedlisko, bąbelki i snopy światła. `render(timeS)` przyjmuje czas prezentacji
sceny w sekundach; `dispose()` usuwa siatki, geometrie i materiały. RoomScene
wywołuje widok tylko z renderu; `loadModels=false` pomija go jak dekoracje.
Zbiorniki nie tworzą colliderów, encji, zdarzeń ani stanu zapisu. Szyby są
zwykłymi blokami `glass_clear`, osłony i podłogi należą do układu pokoju.

### Fauna pokoju

Opcjonalne `RoomDefinition.fauna: FaunaDefinition[]` (`world/faunaSchema.ts`, do 48 wpisów) opisuje
żywe dekoracje bez kolizji, celowania i stanu zapisu; szczegóły: `docs/systems/fauna.md`.
`FaunaView(parent, definitions)` rysuje instancje, `render(timeS)` przyjmuje czas prezentacji,
`dispose()` zwalnia zasoby. Ruch liczą czyste funkcje z `render/faunaMotion.ts`. Komenda debug
`fauna time <sekundy|live>` ustawia czas ujęcia. `loadModels=false` pomija widok.

Materiał z `foliage: true` (`arenaMaterials.json`) trafia do `material.userData.foliage`: nie dostaje
tuszu konturu i zasłania tusz brył stojących za nim (`render/noOutline.ts`, `render/outline.ts`).

### Reflektor obrotowy

Opcjonalny wpis `setPieces[]` z rodzajem `searchlight` przyjmuje pozycję osi w metrach, bazowy azymut `yaw`, półzakres obrotu `sweepRad` (0…π), kąt skierowania w dół `tiltRad` (0…π/2) i okres pełnego cyklu `periodS` (>0). Lokalny kierunek zerowy to +Z. Soczewka, snop i plama światła śledzą ten sam zegar renderowania. Reflektor jest dekoracją bez kolizji.

Rodzaj `spinner` obraca model miasta `model` wokół lokalnej osi `axis` (`x`, `y` albo `z`) z okresem `periodS` (znak = kierunek); z `swingRad` zamiast obrotu kołysze się o ± ten kąt. `riders[]` rozstawia `count` kopii innego modelu na promieniu `radiusM`: przy osi `y` jadą po okręgu przodem po stycznej, na wysokości `heightM`, z opcjonalnym falowaniem `bobM` / `bobsPerTurn` (konie karuzeli); przy osiach `x` i `z` `upright` trzyma je pionowo (gondole). Element jest kosmetyczny: nie ma kolizji ani wpływu na symulację, więc bryłę i cokół daje statyczna część układu.

Rodzaj `mirror` to krzywe zwierciadła: `panes[]` podaje pionowe tafle (środek, `yaw` lica, `w`, `h` w metrach), `position` punkt wspólnej sondy odbić, a `reflectBox: {min,max}` prostopadłościan wnętrza do korekty perspektywy. Sonda powstaje raz, gdy kamera podejdzie na `tuning.setPieces.mirrorProbeRangeM` i lampy się rozjaśnią, więc odbicie nie pokazuje postaci. Element nie ma kolizji; ramę i bryłę daje układ.

### Ruchome linie: przenośniki, ramiona i pełne bryły (run32)

- `conveyor` rozstawia `count` nośników `model` w równych odstępach na torze `path` (punkty względem `position`; `closed`, `cornerM`). `beatS` to czas przejazdu o jeden odstęp, `holdShare` udział postoju w takcie. Stany nośników liczy czysta funkcja w `world/conveyors.ts`; rysuje je jedna instancjonowana siatka na model.
- `arm` to ramię robota o czterech członach (`models`: `turn`, `upper`, `fore`, `hand`). `keys[]` podaje położenia chwytaka w układzie podstawy w ułamku okresu `t`; `hold` niesie `item`. Kinematykę odwrotną liczy `world/arms.ts`. Podstawę i bryłę ciała daje układ.
- `drive` (w `shuttle`, `conveyor`, `arm`, `spinner`) łączy elementy we wspólny zegar. Mechanizm z efektem `{ kind: 'line', ids }` hamuje linie i trzyma je, dopóki jest włączony; rozruch i hamowanie trwają `tuning.movingPieces.rampS`. Elementy `shuttle` i `spinner` (bez `riders`) z polem `drive` i tym samym modelem oraz skalą rysuje wspólna instancjonowana siatka (`twinPieces`), podobnie części wszystkich ramion.
- `solid: {x, y, z}` (`shuttle`, `conveyor`, wymaga `drive`) to kinematyczna bryła zatrzymująca postacie i pociski. Kurtyna bezpieczeństwa: gdy ktoś stoi na drodze bryły, cała linia czeka, więc element nikogo nie zgniata ani nie rani. Czoło bryły staje `tuning.movingPieces.clearM` (10 cm) przed postacią, a gdy ktoś wpadnie na nie w tym samym kroku, linia cofa się, aż go puści. Linia czekająca dłużej niż `waitS` (1,5 s) cofa się przez `retreatS` (2 s), więc nikt nie zostaje zamknięty między skrzyniami a słupami portalu. Bliżej niż ok. 7 cm Rapier ciągnie postać za kinematyczną bryłą i wpycha ją w ościeże. Regułę liczy `inTheWay` (`world/movingClearance.ts`), wspólna dla linii i dla efektu `mover`. `MovingPieces.step` (`world/movingPieces.ts`) działa w kroku symulacji, a `movingObstacles` podaje nawigacji oba skrajne położenia pełnych `shuttle`.
- `shuttle.cue` gra dźwięk przy dojeździe do `to`, gdy gracz jest bliżej niż `tuning.movingPieces.beatRangeM`.

### Szyna, głos modelu i ruchome ekrany (run31)

- `shuttle` wozi model po odcinku z łagodnym ruszaniem i postojami. `shuttlePosition(def, timeS)` jest czysta: korzysta z niej widok (`render/city/shuttle.ts`) i kinematyczna bryła pocisków z `MovingPieces` (`world/movingPieces.ts`), którą `RoomScene.step` przesuwa zegarem jej linii. Element nie blokuje ciał, więc szynę prowadź nad głowami albo za barierką.
- `spinner` z `blocksBullets: true` dostaje nieruchomą bryłę pocisków. Używaj tego tylko dla brył obrotowych (pierścienie), które pod każdym kątem wyglądają tak samo. Bryła, która nie jest obrotowa (kołyszący się żuraw, chochla i łyżka w `run33`), dostaje też `blockerTurns: true`: wtedy `MovingPieces` obraca kształt pocisków razem z modelem (`spinnerRotation(def, timeS)`).
- `voiceScreen` pokazuje wypowiedzi modelu językowego mapy. `speaker: 'guide'` zamienia go w tabliczkę przewodnika audio z własnymi kwestiami (`museumGuide.pl.json`); wszystkie ekrany mapy mają jednego mówcę. `ModelVoice` (`render/city/modelVoice.ts`) wybiera zdanie do tematu i odsłania je token po tokenie, a `bindModelVoice(bus, player, say)` zamienia zdarzenia (`enemy_killed`, `damage_dealt`, `health_changed`, `parry_success`, `power_used`, `wave_started`, `mechanism_used`, `room_cleared`, `player_died`) na tematy. `CityDressing.say(topic)` przekazuje temat do ekranów. Tempo: `tuning.modelVoice`.
- `src/data/render/printMotion.json` ożywia ekrany modeli `mat_screen_*`: `scroll: [u, v]` przewija teksturę (udział na sekundę), a `blink: {cells, hz, share}` gasi losowe pola siatki diod. Ruch liczy shader w `propPrints.ts`, bez kosztu po stronie procesora.
- Klimat (`ambience` w profilu pogody) przyjmuje też `hum`, `screens` i `radio`.

## Kontrakty: sloty broni 1/2/3 (2026-12-07)

- `WeaponDefinition.category: string` — id z `src/data/weaponCategories.json` (walidowane).
- `src/combat/weapons/weaponSlots.ts` (czyste funkcje, bez DOM): `weaponCategories`,
  `slotClassOf(id, categoryOf)`, `weaponLoadoutIssue(weapons, categoryOf, dualPrimary)`
  (`'empty' | 'tooMany' | 'duplicate' | 'twoSidearms' | 'twoPrimaries' | null`),
  `normalizeWeaponOrder`, `repairWeaponLoadout`, `gunSlotsOf` (`{ primary, secondary }`),
  `equipWeaponInSlot`, `unequipWeapon`, `slotsAccepting`, `weaponKeyTarget(action, weapons, categoryOf)`.
- `weaponSchema.ts`: `weaponCategoryOf(id)`, `weaponSlotClass(id)`.
- `HeldItem.requestBlade()`; `HeldItem` nie przełącza już ręki ponownym klawiszem slotu.
- Talenty: `effects.perks?: TalentPerk[]` (`TALENT_PERKS = ['dualPrimary', 'thirdPower']`), `ResolvedTalents.perks`.
- `MetaManager.hasPerk(perk)`, `MetaManager.dualPrimary` (zamiast usuniętego `weaponSlots`);
  `setLoadout` sprawdza `weaponLoadoutIssue` i zapisuje znormalizowaną kolejność; konstruktor
  i `resetTalents()` naprawiają zestaw (`repairWeaponLoadout`).
- `loadoutSchema.weapons`: 1–3 wpisy na wejściu, po transformacji najwyżej 2 (główna + podręczna
  albo dwie główne), kolejność znormalizowana.

## Strzelanie B-Z1

`WeaponInput.triggerPressed` przenosi nowy klik także między dwiema próbkami
z wciśniętym spustem. Przekazuje go tylko aktywna broń. Dla strzałów
dyskretnych jeden klik przetrwa hitstop. Zmiana broni usuwa żądanie.
`ShotBoost.critical?: boolean` oznacza premię `gunDeadeye`. Trafienia tego
strzału mają tag `#critical` w `damage_dealt`, bez zmiany mnożnika i strefy.

`PlayerController.applyAimKick(pitchDeg, yawDeg)` obraca kierunek symulacji w stopniach.
`recoverAimKick(deg)` cofa do podanego kąta nieskompensowanego odrzutu obu osi po linii prostej.
`PlayerController.weaponMovement` odczytuje stan ruchu, sprintu i lotu dla broni.
`damage_dealt.distanceM?: number` przekazuje przebytą drogę pocisku lub dystans promienia przy trafieniu.
`enemy_killed.headshot?: boolean` oznacza zabójcze trafienie w głowę. Licznik runu przyznaje premię właścicielowi zabójstwa z tagiem `#gun`.
`weapon_spread` przekazuje HUD pola `owner` i `halfAngleDeg`.

### Strefa trafiona promieniem

`struckHurtbox(world, hurtboxes, ray, { collider, timeOfImpact }): Hurtbox | undefined` (`src/combat/damage`) zwraca strefę, którą naprawdę trafił promień. Używaj jej zamiast `hurtboxes.get(collider.handle)` wszędzie, gdzie liczy się głowa. Opcjonalne `Hurtbox.headHandle` to collider głowy, na którą zachodzi klatka. Kierunek promienia musi być jednostkowy; jak blisko środka głowy ma przejść strzał, ustawia `tuning.damage.headThroughChest`.

### Obrażenia jednostek latających

`EntityRegistry.setKindTags(kind, tags)` rejestruje klasyfikację rodzaju encji na podstawie definicji wroga. `DamageInfo.tagMultipliers` mnoży bazowe obrażenia po zastosowaniu `outgoing`, po jednym razie dla każdego pasującego tagu celu. Dron przeciwnika i haker mają tag `#drone`.

### Zestrzelenie jednostki drużyny gracza

`DamageSystem.register(id, health, { deathEvent: 'none' })` zachowuje drużynę encji i reguły trafień sojuszniczych. Przy śmiertelnym trafieniu emituje kolejno `damage_dealt` z `killed: true` i `health_changed` z zerowym HP. Zdarzenie kończące życie gracza lub wroga wymaga domyślnego trybu `deathEvent: 'default'`.
## Dron sojusznika (B-Z5)

`MetaManager.equipDroneModule(id)` sprawdza odblokowanie oraz zgodność slotu i rdzenia. `loadout().drone` zawiera samodzielną kopię wyboru. `DamageTargetOptions.tagMultipliers` ustawia mapę źródła używaną przy braku mapy w trafieniu. Medyk emituje `health_changed` z opcjonalnym polem `tags: ['#drone_heal']` po wywołaniu `Health.heal`.


## Gadżety (slot 4, B-Z4)

```ts
// Zdarzenia (src/core/events.ts)
gadget_stun_bolt: { owner: EntityId; segments: { from: Vec3; to: Vec3 }[] }; // segment 0: wylot -> trafienie, dalej łańcuch
gadget_emp_wave: { owner: EntityId; origin: Vec3; dir: Vec3; radiusM: number; coneDeg: number };
gadget_charge: { owner: EntityId; weapon: string; remainingS: number; totalS: number }; // co >=0,1 s i przy 0

// Definicja broni: opcjonalne chargeCooldownS (odnowienie zamiast ciepła), fireMode 'stun' | 'emp'.
// WeaponDeps.gadget?: { statuses: Pick<StatusSystem,'apply'>; kindOf(id): string | undefined; tagsOf(id): ReadonlySet<string> | undefined }
// Weapon.chargeRemainingS: number; akcja wejścia 'weapon4'.
// weaponSlots: gadgetOf, equipGadget, unequipWeapon(weapons, id, categoryOf), klasa slotu 'gadget'.
```

## Leczenie wiązką Sanitariusza (B-Z13)

```ts
// src/enemies/types.ts
interface AllyView { id: EntityId; position: Vec3; health: number; maxHealth: number; boss: boolean; chestY: number }
EnemyDependencies.allies?(): readonly AllyView[]; // żywi wrogowie ze zdrowiem; dostarcza EnemyManager
EnemySnapshot.healBeam?: { target: EntityId; to: Vec3; feet: Vec3 }; // tylko widok; brak = nie leczy

// Zdarzenie (src/core/events.ts): co krok wiązki, amount = faktycznie odnowione HP
enemy_healed: { id: EntityId; sourceId: EntityId; amount: number };

// Dane archetypu `medic` (enemySchema): opcjonalny blok `heal`
// { rangeM, hpPerS, minMissingFrac, maxChannelS, cooldownS, requiresLos, selfHeal, interruptDamageFrac = 0.15, seekRangeM? }
```

Leczenie idzie przez `Health.heal` celu i towarzyszy mu `health_changed` z `tags: ['#heal']`. Bossów wiązka nie leczy. Dane wroga mają opcjonalne `requiresCompany: boolean`; `enemyRequiresCompany(id)` (`sectorSchema.ts`) czyta je dla `planWaves`, który nie losuje takiego wroga do pustej fali. Bez bloku `heal` archetyp `medic` rzuca truciznę jak dotąd.

## Wsparcie wrogów (B-Z15)

```ts
// src/enemies/enemySchema.ts: opcjonalne bloki
// support: { panicRangeM, followM }                  // wymagany dla kind: 'support'
// shieldAlly: { variant: 'bubble', rangeM, shieldHp, cooldownS, target }
//           | { variant: 'screen', rangeM, standoffM, reassignS, offHeightM }   // screen tylko dla drone
// aura: { radiusM, moveSpeedMult, cooldownMult, exitMarginM }
// summonAllies: { intervalS, firstDelayS, telegraphS, count, maxAlive, enemyId, radiusM, heightM }
// deployTurret: { minRangeM, maxRangeM, deployS, interruptDamageFrac, interruptStunS, maxTurrets, turretId, placeAheadM, cooldownS, coverTimeoutS }

// src/enemies/types.ts
interface AllyView { /* jak w B-Z13 oraz: */ defId: string; kind: string; stats?: Stats }
EnemyDependencies.support?: SupportHub; // tarcze (addGuard), aury (Stats), kotwice dronów-tarcz
EnemySnapshot.support?: SupportSnapshot; // tylko widok i debug

// Zdarzenia (src/core/events.ts)
enemy_shielded: { id; sourceId; amount };
enemy_shield_down: { id; sourceId; reason: 'broken' | 'sourceDied' | 'targetDied' | 'outOfRange' };
enemy_summoned: { id; sourceId; enemyId: string };
```

Tarcze idą przez `DamageSystem.addGuard` (pochłaniają obrażenia gracza, nie `#status` ani `#hazard`). Aura dodaje `StatModifier` ze źródłem `aura:<id>` (`moveSpeed` mult, `attackSpeed` mult 1/cooldownMult); `attackRate(stats)` (`supportAura.ts`) skraca odnowienia. Wrogowie przyzwani przez `deps.spawnEnemy` nie wchodzą do licznika fali. Zapowiedzi: `enemy_telegraph` `kind` `shield|summon|deploy`.

```ts
// boss4: ogień Infernexa
// KnockPattern.burnS — cios ognisty podpala (status `burning`, tag `#fire`); KnockPattern.pool — ślad/kałuża ognia.
// BossPattern { kind: 'sweep', rangeM, arcDeg, durationS, halfWidthM, tickS, burnS } — obracany strumień ognia.
// drone.kamikaze.burnS — wybuch zarodnika podpala; BlastSpec.burnS przekazuje status trafionym.
// EnemySnapshot.jet — stan strumienia (łuk, bieżący kierunek, długość do osłony); EnemySnapshot.pools — ogień na podłodze.
// roomSchema simulation.variant: 'infected', simulation.columns: { x, z, heightM }[] (sam render; kolizja z bloków),
// simulation.outline: 'circle' | 'hex', simulation.risers { cells, count, warnS, moveS, holdMinS, holdMaxS }.
// RiserField (src/world/risers.ts): step(dt, occupants), states → SimulationVoid.setRisers(states).
```

## Elementy interaktywne pokoi

Dane: opcjonalne `RoomDefinition.mechanisms` (`mechanismSchema`, `src/world/mechanismSchema.ts`). Opis pól i zasad:
[systems/mechanisms.md](systems/mechanisms.md).

- `MechanismSystem` (`src/world/mechanisms.ts`): `focus(eye, dir, maxM)` → `{ id, prompt } | null`
  (pomija przełączniki za ścianą i płytki oglądane od tyłu), `use(id, source?)`,
  `step(dt)` przed krokiem gracza, `platforms(): MovingPlatform[]`, `hazardDisabled(id)`, `darkAreas()`, `state()`, `dispose()`.
  Scena podaje `targets`, `push`, `detonate` i `supply`.
- `mechanismObstacles(mechanisms)`: bloki dla nawigacji (spoczynek i pozycja końcowa części ruchomych).
- Zdarzenia: `mechanism_used { id, by }`, `mechanism_cue { id, cue, point }` (dźwięk), `mechanism_message { text }` (HUD).
- `HazardSystem` przyjmuje `disabled?(id)`; `Enemy.moveTo?(feet)` przestawia wroga natychmiast.
- `query('mechanisms')` zwraca `MechanismState[]`.

## Wieżyczki jezdne i minimapa

```ts
// EnemyDefinition.drive { accelMps2, brakeMps2, turnDegS, trackM, wheelRadiusM, minTargetM, standoffM, relocateM,
//   settleS, maxStepM, maxSlopeDeg, mountModel } — wyklucza `stationary`; liczby wspólne: tuning.enemies.wheels
// EnemySnapshot.chassis?: { yaw, pitch, grade, left, right, speed } — tylko widok, debug i testy
enemy_drive: { id; cue: 'roll' | 'brake'; point };            // src/core/events.ts
EnemyManager.spawn(id, position, stealth?, { mounted?, yaw? }); // mounted: stałe stanowisko
// Dane: encounter.mounted?: string[] (wymaga deployment[enemy]), guards[].mounted?: boolean
MountPosts: place(key, enemyId, position, yaw), remove(key), clear(), render()   // src/enemies/mountPosts.ts
outOfView(view, sightHeightM, cast) → (point) => boolean;     // src/world/arenaSpawns.ts
pickHiddenSpawn(points, player, minM, hidden, rng) → Vec3 | null;

// Minimapa: src/ui/minimap.ts, src/ui/minimapMarks.ts, src/world/minimapPlan.ts, src/world/minimapGeometry.ts
new Minimap({ layout, marks(add), gates?() }, tuning).render({ x, y, z, yaw }, visible);
RoomScene.minimapGoalSource?: () => Iterable<Vec3>;           // misja liniowa podstawia pozycje celów z poziomu
Settings.minimap: { enabled: boolean; size: 'small' | 'medium' | 'large'; rotate: boolean };
```

## Spelle: poziomy, zakup i świat mocy

Opis: [systems/powers.md](systems/powers.md), [systems/meta.md](systems/meta.md).

```ts
// src/combat/powers/powerSchema.ts
type PowerLevel = 1 | 2 | 3; type PowerLevels = Record<string, PowerLevel>;
// PowerDefinition: levels [{ description, patches }] × 3, summary, icon ('powers/<id>')
powerAtLevel(id, level): PowerDefinition;                      // src/progression/patches.ts
resolveLoadout(loadout, patches, powerLevels?): ResolvedLoadout; // poziom przed łatkami

// src/progression/meta.ts
powerSlots: number;                      // 2 + perk 'thirdPower'
powerLevel(id): 0 | PowerLevel; runPowerLevels(): PowerLevels;
buyPower(id): void; upgradePower(id): PowerLevel;             // rzucają komunikat po polsku
// src/progression/powerShop.ts: powerShop, nextPowerPrice(entry, owned)

RunState.powerLevels?, MetaState.powerLevels?, rekord misji.powerLevels? // brak = poziom 1

// PowerDeps (opcjonalne)
world?: PowerWorld;   // body, fits, teleport, clear, ground, next (src/physics/powerWorld.ts)
friends?(): readonly { id; position }[]; // sojusznicy dla Leczenia
```

Zdarzenia: `power_active { power, user, remainingS }` (0 = koniec), `power_cooldown_paused { power, user, paused }`,
`power_effect { power, user, effect, point, dir?, radiusM? }` (tylko obraz i dźwięk), `power_upgraded { power, level }`.
`power_denied.reason` zna też `full_health` i `no_space`.
`Explosion.wallsShield` chroni cele za ścianą; wybuchy broni go nie używają.

## Balans walki i presja fal

Opis: [systems/combatBalance.md](systems/combatBalance.md), [systems/threat.md](systems/threat.md), [systems/enemies.md](systems/enemies.md).

```ts
// src/world/waves.ts
WavesDefinition.overlapAlive?: number;                      // domyślnie 0
WavesDefinition.emptyBreakCapS?: number;                    // tylko plan fal runu, po ostatnim zabiciu
scaledCounts(groups, difficulty): number[]; scaledMaxAlive(maxAlive, difficulty): number;
// wave_started.count obejmuje niedobitki poprzedniej fali

// src/progression/threatSchema.ts (threat.json), wszystkie pola opcjonalne
ThreatLevel.bossHealth?: number;                            // zamiast enemyHealth dla kind 'boss'
ThreatLevel.overlapAlive, .attackTokens, .shotTokens: number; // domyślnie 0
// src/world/threat.ts
threatModifiers(level, boss = false): StatModifier[]; threatDirector(director, level): director;
// src/enemies/manager.ts
EnemyManager.setSpawnModifiers(mods, bossMods = mods): void;

// src/world/difficulty.ts
DifficultyProfile.lead: number;                             // 0–1, wyprzedzenie strzału

// src/enemies/types.ts
getTarget(): { …; guessed?: boolean } | null;               // pozycja przypuszczalna: marsz, bez ataku
Enemy.groundM?: number;                                     // podłoga pod latającym, dla nawigacji
// Dane wroga: lunge?: { rangeM, speedMS, approachScale, trackDegS, lockS }, hurryScale?: number
// DirectorDeps.target().yaw?: kierunek patrzenia gracza, włącza limit ataków spoza kadru
new StrandedWatch(tuning.enemies.stranded, { hidden(point), place() }).step(dt, manager);
```

## Taktyka oddziału

`EnemySnapshot.role?: 'suppress' | 'flank' | 'hold'` oraz `shaken?: boolean` opisują
bieżący przydział i reakcję morale. Widok tylko odczytuje te pola. Definicja wroga
przyjmuje `temperament` (disciplined domyślnie, aggressive, cowardly, machine).
Profil trudności zawiera `campThresholdS`, `roleFlankChance` i `moraleStrength`.
Manager przyjmuje opcjonalny rejestr `commands` kontekstu dla `ai roles`.
Taktyki słuchają `wave_started` (numeracja od 1), `enemy_killed` i ogłuszeń.
Ruch używa tego samego wsadu nawigacji co pościg. Cel misji i bramka
`attackGate` zachowują pierwszeństwo. Tylko zapamiętany kontakt wzrokowy
może być celem dodatkowego rzutu przy utracie widoczności.

## Osłony Strzelców

Opis: [systems/enemies.md](systems/enemies.md), sekcja „Strzelec przy osłonie”. Liczby: `tuning.enemies.cover`.

```ts
// src/enemies/cover/coverMap.ts (bez three i DOM)
buildCoverMap(blocks: readonly RoomBlock[], config: CoverMapConfig): CoverMap;
CoverMap.points: readonly CoverPoint[];           // id = indeks; low | high; peeks: left | right | over
CoverMap.near(position, radiusM, out): CoverPoint[];
peekPosition(point, side, config): Vec3;
// src/enemies/cover/coverSelect.ts
CoverReservations: reserve(pointId, owner) | release(owner) | ownerOf(pointId) | entries() | clear();
pickCover(map, reservations, query, { losBlocked, reachable }, weights, rng): { point, side } | null;
// src/enemies/cover/coverTactics.ts: travel | settle | hide | peekOut | peekHold | peekIn | blindFire | reload | leave
new CoverTactics(config, mapConfig); start(choice, rng, { peekOutS?, peekHoldS? }); step(dt, input): CoverCommand; peekDue(dt); cancel();
// step zwraca zawsze ten sam obiekt komendy

// Podłączenie
EnemyManagerOptions.cover?: CoverMap;             // pusta mapa = brak mapy
EnemyDependencies.cover?: { map: CoverMap; reservations: CoverReservations }; // src/enemies/cover/coverUser.ts
EnemySnapshot.cover?: { phase: CoverPhase; phaseT: number; height: 'low' | 'high';
  side: PeekSide | null; crouch: number; yaw: number }; // crouch 0..1 wygładzone; yaw w stronę osłony
```

`RoomScene` i `ai-test` budują mapę z bloków raz przy wczytaniu. Menedżer trzyma rezerwacje i zwalnia je po śmierci,
usunięciu i w `despawnAll`. Widok (poza kucania i przechył) czyta `EnemySnapshot.cover`.

## Ostrza żywiołów

`BladeDefinition.element?` zawiera rodzaj żywiołu, kolory `glow` i `core`,
aplikacje `onHit` oraz parametry `ignite` albo `chain`. Bez tego pola ostrze
nie przekazuje dodatkowych statusów ani danych efektów.

`BladeDeps.statuses?` to system statusów sceny. Ostrze sprawdza `has` przed
trafieniem i po udanym zapłonie zdejmuje samo `burning` przez
`StatusSystem.remove(target, id)`. `targets?()` zwraca id wrogów,
`elementPosition?(id)` daje środek celu (domyślnie `positionOf`),
a `castWall` sprawdza widoczność każdego przeskoku.
Bezpośrednie i wtórne trafienia przekazują `DamageInfo.statuses`.
Wtórne obrażenia mają tagi `#derived` i `#synergy`.

Zapłon emituje `explosion` z punktem, promieniem, właścicielem i tagami ognia.
`BladeView` opcjonalnie przekazuje `element`, punkt `ignition` i `elementArc`
w formacie łuku Błyskawicy (`points`, `ageS`, `fork: true`). Łuk zaczyna się
na trafionym wrogu. Renderer odczytuje jego stan tak jak dla mocy łańcuchowej.

## EQ1 — ekwipunek gracza

```ts
export const GEAR_SLOTS = ['core', 'weave', 'servo', 'lens'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
export type GearRarity = 1 | 2 | 3 | 4 | 5;
export interface GearAffix { id: string; roll: number }
export interface GearItem { uid: string; defId: string; rarity: GearRarity; affixes: GearAffix[]; locked: boolean }
export interface GearState {
 items: GearItem[];
 equipped: Partial<Record<GearSlot,string>>;
 nextId: number;
 pity: number;
}
export type GearRoll = Omit<GearItem,'uid'|'locked'>;
```

W `core/metaTypes.ts` pole `MetaState.gear?: GearState` obejmuje też założone sztuki. Brak pola oznacza pusty stan. Karta `RewardCard` ma dodatkowy wariant `{ id: string; kind: 'gear'; item: GearRoll }`. Dopiero odbiór nadaje uid g<n>. Licznik nextId rośnie, pity liczy odebrane wybory bez przedmiotu. Roll 0–1 interpoluje liniowo zakres dodatku.

`MetaManager` udostępnia `gearItems(): GearItem[]`, `equipGear(uid)`, `unequipGear(slot)`, `lockGear(uid, locked)`, `salvageGear(uids): number` (NOX), `mergeGear(uids): GearItem` i `runGear(): GearItem[]`. Błąd walidacji rzuca Error przed zmianą stanu. `RunState.gear?: GearItem[]` i checkpoint misji przechowują kopię założonych na starcie, z pominięciem wyzwań i czasówek.

`progression/gearCrafting.ts` eksportuje `mergeCost(rarity)` (0 dla V), `mergeOutcomes(items): { defId: string; chance: number }[]`, `mergeItems(items, rng): GearRoll` i `autoPick(state, rarity): string[]`.
`progression/gear.ts` eksportuje gearDefinitions, gearConfig, `itemPower(item): number`, `resolveGear(items): { modifiers: StatModifier[]; triggers: { sourceId: string; trigger: ImplantTrigger }[]; sets: { setId: string; pieces: number; active: (2 | 4)[] }[] }` oraz GearSystem z set, clear i triggers. Źródła to `gear:<uid>` i `gear-set:<id>`. `itemPower` zwraca zaokrągloną sumę ważoną. `gearTrigger(item)` zwraca wyzwalacz dla poziomu przedmiotu lub undefined. Definicja rdzenia ma `trigger` (IV) i `triggerV` (V).

`progression/gearText.ts` eksportuje `describeGearModifier(m: ImplantModifier): string`, `describeGearTrigger(trigger: ImplantTrigger): string` i `gearSetInfo(setId: string): { name: string, two: string, four: string }`. Opisy nie zawierają numerów progów. Odczyt schowka, karty i kopii w grze naprawia listę dodatków bez ponownego losowania.

`RunManager.newDailyRun(day)` używa wyłącznie presetu i trudności wyzwania. `missionEquipment(timed = false)` pomija sprzęt dla czasówki. W kopii `MetaManager.pendingRewardChoice` karta przy pełnym schowku dostaje opcjonalne `salvageNox` do wyświetlenia. Zapis i naliczenie NOX nie zależą od tego pola.

### Dane pozy przeciwnika

`MotionSample.swinging` oznacza ostatnią ćwiartkę zamachu lub aktywny wymach broni białej. Widok odczytuje to pole po wyborze klipu. Parametry `enemies.enemyMotions.trail` to czas życia `lifeS`, krycie `opacity` i ułamek długości do początku śladu `innerFrac`. Czasy przejść określają `guardFadeS` i `pistolsFadeS`. Snapshot pozostaje bez zmian.

Pola opcjonalne `EnemySnapshot` opisują wyłącznie animację. `heading?: number` to azymut faktycznego kroku w świecie w radianach (od +Z ku +X), publikowany przez Assaulter, Gunner, Support i Medic. Te same klasy przekazują `targetDistanceM?: number` w metrach do rozpoznanego celu dla gestów kontaktu i rozkazu `rushing`. Assaulter wystawia `finishedMove?: EnemyMoveState['kind']` podczas regeneracji lub ogłuszenia po ruchu specjalnym. Gunner podaje `aimPitch?: number` w radianach od poziomu lufy podczas przerwy oraz `burstAgeS?: number` od początku serii do końca przerwy. Support i Medic podają `supportActionS?: number` od wezwania lub rzutu, na czas skutku i powrotu.

### Nagrania: efekty, pętle i muzyka

Zdarzenie `player_footstep: { id: EntityId; point: Vec3; speed: number }` wysyła kamera gracza (`player/footsteps.ts`), a nie symulacja: krok co `audio.footstep.strideBaseM + strideSpeedS × prędkość`, tylko na ziemi i poza ślizgiem. Nikt poza audio go nie słucha.

`AudioSystem.setFloors(blocks: readonly FloorBlock[] | null)` podaje bloki pokoju (`position`, `size`, `rotation?`, `material?`), z których `audio/surfaces.ts` odczytuje podłoże: `surfaceAt(point): { surface: 'concrete' | 'metal' | 'wood' | 'dirt' | 'water'; level: number }`. Nazwy materiałów na podłoża zamienia `src/data/audio/surfaces.json`. Reguła SFX dostaje warunek `surface`.

`SfxSound` ma dodatkowe pole `scope?: 'hub' | 'mission'`: kiedy wczytać nagrania z góry (inne wczytują się przy pierwszym użyciu, a do tego czasu gra synteza). `AudioSystemOptions.scope?` wybiera zestaw; bez niego wczytują się wszystkie. `AudioSystem.play(name, { point?, level? })` przyjmuje mnożnik głośności.

`src/data/audio/loops.json` (`audio/loops.ts`, `loadLoops`): `ambience` to rodzaj źródła (`AmbienceKind | 'train'`) → `{ file, lengthS, gain, once? }`, `voices` to pętle `blade` (ostrze w ręce gracza) i `drone` (silnik drona). Plik ma na obu końcach margines `audio.loopMarginS`, więc zapętla się między `margin` a `margin + lengthS`. Rodzaj bez wpisu albo bez wczytanego pliku gra syntezą. `LoopLibrary.request(kind): Promise<boolean>` wczytuje plik najwyżej raz, `get(kind)` oddaje bufor. `prepareAmbience()` czeka na pętle użytych rodzajów najwyżej `audio.loopWaitS`; później wczytane nagranie zastępuje syntezę z przenikaniem `audio.loopFadeS`.

`MusicLoop.recordings: MusicRecording[]` w `music.json` (co najmniej jedno; muzyki z syntezy nie ma) wskazuje pliki z `public/assets/music/`: `{ file, gain = 1, loopStartS = 0, loopEndS = koniec pliku, loopFadeS = 1, sync? }`. Pierwszy przebieg gra od początku pliku. W `loopEndS` drugi egzemplarz wchodzi od `loopStartS` i przenika się z pierwszym przez `loopFadeS` ze stałą mocą, w czasie `AudioContext`. Kilka nagrań to warianty: pierwszy z seeda, kolejne po kolei, a w jednym stanie następny po `audio.musicRotateS`. Utwory o tym samym `sync` przechodzą jeden w drugi w tej samej fazie pętli. `MusicSystemOptions.loadTrack?` pobiera plik, `MusicSystem.preload(id)` wczytuje go z wyprzedzeniem, w pamięci zostaje `audio.musicKeep` utworów.

Nowe pętle: `menu` (`audio/menuMusic.ts`, `startMenuMusic(): () => void`), `club` i `clubCombat`. Pole pokoju `music?: RoomMusic` = `{ calm?, combat?, boss?, stealth?, clearZone?: { minX, maxX, minZ, maxZ, fadeM } }` ma pierwszeństwo przed paletą misji. `RoomScene` wysyła przy starcie `room_music: { music: RoomMusic | null; next: 'combat' | 'boss' }`. `MusicDirector.muffledAt(point)` (0–1) mówi, jak bardzo muzyka jest za ścianą, a `MusicSystem.setMuffled(amount)` ustawia filtr dolnoprzepustowy. `MusicDirectorOptions.onNext?(id)` zapowiada utwór do wczytania: walkę lub bossa podczas spokoju, spokój podczas walki.

`src/data/audio/uiSamples.json`: nazwa dźwięku interfejsu → lista `{ file, gain }`; `UiSounds` losuje kolejno i ma zapas w przepisie.

### Łuk impulsowy

Dla definicji lob z polem `draw` wejście `WeaponInput.triggerHeld` napina cięciwę.
Zwolnienie wyzwala impuls. `cancelDraw` przerywa naciąg bez strzału przy zmianie
przedmiotu lub śmierci, podobnie jak `cool` i `reset`. `Weapon.drawProgress` zwraca
ułamek napięcia do symulacji balansu. Widok FPP korzysta z `weapon_draw` i
`weapon_fired`. Węzły GLB `limb_top`, `limb_bottom`, `string_top`, `string_bottom`
i `nock` obsługują ruch ramion i chwyt cięciwy. HUD ukrywa celownik i ciepło.

### Pędnik i Paralaksa

Wariant `spread` z opcją `momentum` gromadzi energię za poziomy dystans pomiędzy próbkami `WeaponInput.origin`. Wariant `projectile` z opcją `echo` używa `WeaponDeps.castBeam` do zapisania punktu w świecie. Po części odstępu między strzałami nadaje drugi pocisk z aktualnego `origin` w stronę tego punktu. Tylko pierwszy impuls emituje `weapon_fired`, pobiera amunicję, ciepło i progi perków. Drugi emituje `weapon_echo`. FPP odczytuje `weapon_cycle` dla właściciela i bieżącej broni. Schowanie broni i reset kasują energię oraz oczekujący impuls.

### Krosno

`ProjectileSpec.tripwire` opisuje zaczep stawiany przy pierwszym trafieniu. `ProjectileSystem.tripwires` przechowuje aktywne odcinki i pojedyncze zaczepy dla renderera. `pendingPin(owner)` zwraca oczekiwanie na drugi zaczep. `Weapon` przekazuje ten stan przez `weapon_cycle`, a przy połączeniu `ProjectileSystem` emituje `weapon_link` do audio. Scena `weapons-test` udostępnia liczbę gotowych pułapek w `query('tripwires')`. Rozstawione odcinki pozostają aktywne po zmianie broni, `dispose()` systemu pocisków czyści wszystkie pułapki.

## B3 — implanty

- Opcjonalne `when.armedBy` z polami `event`, `tagsAny?`, `windowS?` przygotowuje jednorazowe wykonanie wyzwalacza przez SynergySystem. Sygnalizacja przez `synergy_triggered`.
- `RunState.implantDice` przechowuje pozostałe wymiany, `implantOffer` zawiera nodeId, options i seen. `RunEconomy.reroll(id)` wymienia jedną kartę na ekranie reward przez `RunManager.spendImplantDie(options, seen)`. Akcja UI i replay `reroll(id)` używają id odrzucanej karty. Checkpoint zachowuje stan wymiany.
- Dwa niezależne od ścieżek bojowych poziomy talentu kupowane za punkty talentów wpływają na początkową pulę kostek w RunManager.

### Klaser i Cisza

- `MetaManager.exchangeLegendFragment(from, to)` przenosi jeden fragment między legendami, pobiera koszt z konfiguracji nagród i zwraca indeks nowego fragmentu lub null. Klaser zapisuje meta po wymianie.
- `PlasmaBlade.stepConcealment(dt, held, seen)` aktualizuje ukrycie w kroku symulacji. `seen(rangeM, halfAngleDeg)` sprawdza widoczność w scenie. Oba dostawcy celów AI pomijają gracza przy `blade.concealed`. `BladeDeps.ambushRng` to osobny strumień losowania ciosu z ukrycia. `Hud.setConcealed(active)` sygnalizuje ukrycie.

- `MetaManager.saveLegendExchange(from, to, save)` przygotowuje kopię meta i po udanym zapisie przenosi zmianę na aktywny stan. `HubPanelContext.save(draft?)` przyjmuje opcjonalny stan do zapisu. Zdarzenie `legend_exchanged { from, to, cost }` odświeża saldo. `RewardChoiceOptions.exchange?` zwraca dostęp do aktualnego menedżera po odebraniu karty, również w podsumowaniu runu.

### Ukrycie w widoku FPP

Opcjonalne `BladeView.concealed` informuje o aktywnym ukryciu. `FppViewModel` korzysta z `concealment.opacity` definicji ostrza wyłącznie w przebiegu koloru rąk i trzymanej broni.

### Klinga Inferno

Model `inferno.glb` zachowuje gniazda `blade` i `blade_tip`. Flaga glTF `extras.flameEdge` na `blade` wybiera płomienie wokół fizycznej klingi zamiast standardowego rdzenia plazmowego. Bez flagi pozostaje dotychczasowy efekt.

### Mgła wokół klingi

Opcjonalne `BladeDefinition.mist` definiuje kolory `glow` i `core` dla klingi, poświaty oraz smugi. `BladeFxItem.concealed` zwiększa gęstość dymu tylko w ukryciu. Efekt nie zmienia widoczności dla AI.

### Akcenty rąk FPP

`HandRig.setAccent(color)` ustawia lokalny kolor świateł dłoni i karwasza. `FppBlade` przekazuje kolor wyposażonego ostrza także dodatkowym dłoniom przekazanym przez `FppViewModel`. Aktywny Rezonans tymczasowo zmienia kolor rdzenia dłoni.

### Ostrza Volta i Kręgu Echa

Model `volt.glb` używa gniazd `blade` i `blade_tip`. Flaga `extras.arcEdge` na `blade` włącza łuki między elektrodami. `attachEchoBlade` zakłada klingę Kręgu Echa na lokalnej osi +Y od 0 do 1. Widoki Kane’a i Twin odpowiadają za jej skalę, światło, smugi i zwalnianie zasobów.

## Pewny zapis (28 XII 2026)

```ts
// SaveStore
saveMeta(data: MetaSave, check?: (saved: MetaSave | null) => void): Promise<void>;
// `check` dostaje zapis obecny w bazie, w tej samej transakcji; wyjątek przerywa zapis.
class SaveRefusedError extends Error {} // odmowa zapisu, gracz dostał już dokładny komunikat
showSaveWarning(message: string): void;
dismissSaveWarning(): void;
claimRewardAndSave(store, manager, runId, cardId); // manager zmienia się dopiero po udanym zapisie
repairMetaState(raw: unknown): MetaState | null; // src/progression/metaRepair.ts
```

`saveMetaManager` odrzuca (`SaveRefusedError`), gdy profil w bazie zmienił się od ostatniego odczytu lub zapisu tej karty. `updatedAt` rośnie ściśle i służy jako numer wersji.

## Bestiariusz

`EnemyManager.spawn` emituje na końcu `enemy_spawned { id: EntityId; enemyId: string }` (`entity_spawned.kind` to tylko archetyp). `BestiaryTracker(bus, { active? })` (`progression/bestiary.ts`): `tally`, `empty`, `restore()`, `drain()`, `dispose()`; liczy spotkania (0) i zabójstwa gracza oraz sojuszników. `RunAchievementProgress.bestiary?` i `MissionSave.bestiary?` przenoszą przyrosty. Meta: `bestiary?: Record<string, number>`, `MetaManager.addBestiary(tally)`; dla debug `debugSetBestiary`, `debugResetBestiary`.

## Raport śmierci

Zdarzenie `enemy_ordnance { id, owner }`: ładunek (granat, rakieta, mina) należy do wroga `owner`. `combat/damage/damageLog`: `new DamageLog(bus, { playerId, yaw, health, locate? })`, `step(dt)`, `reset()`, `dispose()`; `buildDeathReport(log, cause?)`, `latestDeathReport(cause?)`. `locate(id)` podaje pozycję wroga: z niej liczy się kierunek ataku, który sam go nie ma (lasery, fale, ciosy bossów).

## Rewanże

- `rematchBoss(base: EnemyDefinition, tier: RematchTier, cooldownMult = 1): EnemyDefinition` (`src/world/rematch.ts`): klon z łatkami stopnia, walidowany `enemySchema`. `cooldownMult` pochodzi z warunku walki (`conditionCooldownMult`).
- `RoomSceneOptions.enemyDefinitions?` i `EnemyDependencies.definitions?: ReadonlyMap<string, EnemyDefinition>`: nadpisane definicje wrogów dla jednej sceny.
- `RoomScene.maxHealth: number`.
- `MetaState.rematch?: Record<'1'|'2'|'3', { bestS: number | null; bosses: number }>`.
- `MetaState.rematchConditions?: string[]`: id warunków walki, z którymi ukończono rewanże.
- `MetaManager.recordRematch(tier, s, bosses, condition?)` zwraca `{ s, bosses, completed, previousS, bestS, reward, marked }`. Z `condition` nie rusza rekordów stopnia.
- `RoomSceneOptions.mutators?: readonly ArenaMutator[]`: stałe warunki walki pokoju. Efekty dzieli `mutatorModifiers`, wyzwalacze `mutatorTriggers` (`src/world/arenaMutators.ts`), wspólne z `Arena`.
- Scena `rematch`: `?scene=rematch&tier=1|2|3` i `&condition=<id mutatora>`, w debug także `&from=boss4` (trening bez zapisu) i `&loadout=`. `query('rematch')`, komenda debug `rematch pick`.

## Duch „Na czas”

`SaveStore.ghost?: GhostSavePort` (`load(missionId): Promise<GhostRun | null>`, `save(run)`), format w `src/core/ghostSave.ts`. Nagranie i odczyt: `src/world/ghost.ts` (`GhostRecorder`, `ghostTrack`, `sampleGhost`). `RoomScene.playerView` i `PlayerController.view` dają stan gracza bez kopii, tylko do odczytu. `query('ghost')` w misji: próbki, wczytana próba, widoczność, pozycja.

## Bronie: rozrzut w biegu

Broń pociskowa: opcjonalne `sprintSpreadScale` (liczba >= 1) zastępuje `tuning.weapons.sprintSpreadScale` dla tej broni. `measure(gun, runs, compensation, cases = scenarios)` w `balance/weaponEffective.ts` przyjmuje też broń `spread` i rzuca błąd, gdy scenariusz przekracza zasięg pocisku. Liczniki osiągnięć: `kills_sg8`, `kills_pm45`, `kills_r90`.

## Tryb foto

`Scene.photo?(): PhotoHost | null` (`src/scenes/index.ts`), tylko odczyt świata; `null` = teraz niedostępny. `PhotoHost { origin: { position, yaw, pitch }; sweep(from, to): Vec3 }` (`src/core/photo.ts`). Scena z `photo()` musi w `render` przyjmować obcą kamerę i chować wtedy ręce gracza. `PauseMenu.show(canReturnToHub, canPhoto)`. Znaczniki w świecie chowa się po nazwie obiektu (`WORLD_MARKERS` w `src/ui/photoMode.ts`).

## Mutatory areny: efekty, wyzwalacze, pary

- `arenaMutatorSchema`: `effect` i opcjonalne `also` (efekt z `target: 'player' | 'enemies'` albo starszy bez celu), `triggers` w kształcie `implantTriggerSchema`, `excludes`. `mutatorEffects(m)` zwraca wszystkie efekty, `mutatorsCompatible(a, b)` mówi, czy para jest dozwolona, `loadArenaMutators(raws)` waliduje katalog.
- `SynergySystem.setMutatorTriggers([{ mutatorId, trigger }])`: drugie źródło wyzwalaczy obok `setImplantTriggers`. Nie emituje `synergy_triggered`. Wyzwalacz `enemy_killed` złożony tylko z `heal` liczy odnowienie osobno dla każdego pokonanego i łapie też zabójstwa z tagiem `#synergy`.
- `Hud.notice(text)`: opis nowych warunków walki (3 s, wiersze po znaku nowej linii); pusty tekst chowa tylko ten opis.

## Wyjście ze sceny i zaległe zapisy

- `Scene.beforeLeave?(): Promise<unknown>`: menu pauzy („Menu główne”, „Kryjówka”) woła je przed zmianą strony i czeka najwyżej `tuning.run.rewardSaveTimeoutS`. Kryjówka ponawia nieudany zapis, rewanż dopisuje zaległe wyniki, a arena, rewanż i misja pokonanych wrogów.
- `settled(work, timeoutS)` (`src/core/settled.ts`): czeka na koniec pracy albo na limit, nigdy nie rzuca.
- `returnIdleTime(time)` (`src/ui/idleClockHost.ts`): oddaje do zegara kryjówki czas z rozliczenia, które odrzuciła kontrola dwóch kart.
- `rematch` i `bestiary` w zapisie nie mają cichego `.catch`: uszkodzenie naprawia `repairMetaState`, z kopią i komunikatem.

## Zdarzenia na trasie

Węzeł `event` kieruje z mapy na ekran `event`. Host przekazuje do RunScreens
`event?: { definition: RunEvent, maxHp: number, result?: EventResult }` i akcję
`chooseEvent?(choiceId: string)`. Po wyborze RunManager emituje
`run_event { nodeId, eventId, choiceId }`, host zapisuje pełny stan, a `next()` wraca na mapę.
RunState zachowuje opcjonalne `events`, `boons` i `nextFight` (budgetMult, creditsMult, rarityUp).
RunEconomy obsługuje źródło implantu `event`. RoomScene nakłada źródła `boon:<id>`.

## Cechy elit

`planTraits(sector, node, seed, threatLevel)` zwraca przydział jednostki i identyfikatory cech lub null. `waves[].groups[].traits?: string[]` wymaga jednej sztuki. Trzeci argument `WaveDirectorDeps.spawn` przenosi listę do `SpawnOptions.traits`. `EnemyManager.traits` obsługuje stan i zapytania. Zdarzenie `enemy_trait { id, trait, phase }` ma fazy spawned, telegraph, triggered i broken. Zapowiedzi emitują również enemy_telegraph. Pokój udostępnia limit żywych i pobór energii, run rozlicza premię przez addCredits.

`RoomPlanner.planWaves` przyjmuje na końcu opcjonalne `forcedTrait` dla debugowania elit. `EnemyManagerOptions.drainEnergy` obsługuje Pijawkę, a `reinforce` zwraca id lub null po sprawdzeniu limitów. `trait_reinforcement { id }` dołącza posiłki do fali przez `WaveDirector.trackReinforcement` i wyłącza ich kredyty. `trait_message { text }` trafia do kolejki komunikatów HUD. `SupportHub.grantShield` przyjmuje opcjonalny callback trafienia, `refillShield(sourceId)` uzupełnia istniejącą osłonę. `query('traits')` zwraca wpisy dla par wróg–cecha z odliczaniem, stanem aktywacji, HP osłony i listą chronionych.

## Egzekucje

`pickExecution(context)` wybiera pierce, cleave, plunge, behead, scissors, whirl albo rip. ExecuteSystem rejestruje przed deal zegar prezentacji dla pary bus i cel. Odczytują go śmierć i EnemyShatter, a scena przesuwa go przez advancePresentation(pdt) przed krokiem ostrza. BladeView.execution udostępnia style, timeS i durationS w czasie gracza oraz phase i phaseT dla smugi. Przerwanie widoku nie anuluje rozpadu.
