# Pokoje runu — F3-03

## Run14: dekoracja cel

Opcjonalne `inmates` jest odrębne od `civilians`: więźniowie nie uczestniczą
w symulacji i nie są celami walki. Kontrakt w `docs/api.md`, walidator
`inmateSchema.ts`, czysta trajektoria w `render/inmateMotion.ts`, widok
`render/inmateView.ts`. Każdy zajęty lokal ma gruby kolider `glass_clear`
w stalowej ramie oraz osobną podłogę, ściany i strop. Siedem pozycji obejmuje
siedzenie, spacer, obserwowanie szyby, odpoczynek na pryczy, ćwiczenia,
opieranie się oraz nieruchome ciało. Lokalne seedy z numeru celi i seeda
pokoju zapewniają powtarzalność bez zużywania generatora losowego runu.
Dokument mapy: `docs/maps/run14.md`; scena: `?scene=room-test&room=run14`.

## Żywe zbiorniki — run13

Opcjonalne `aquariums` opisuje kosmetyczne objętości wody, siedlisko i ławice.
Kontrakt pól: [API](../api.md#żywe-zbiorniki-oceanarium--run13).
Zod sprawdza zamkniętą paletę Neon Noir, unikalne id, limity liczebności oraz
`abs(center) + range + scale ≤ size / 2` dla każdej osi. `scale` obejmuje model
i maksymalną deformację płetw; środek toru jest lokalny względem środka wody.
Nie należy prowadzić toru przez dekoracyjne skały; szyby, dno i krawędzie
zbiornika pozostają poza obwiednią zwierząt.

`AquariumView` ma własne instancje gatunków i shader animujący ciało/płetwy.
Każda ławica to jeden `InstancedMesh`; kamienie, wodorosty i korale są scalone
w jedną geometrię na zbiornik. Bąbelki są instancjami, snopy światła używają
przezroczystości wygaszanej przy krawędzi. Piasek otrzymuje tanie ruchome
kaustyki. `substrate: false` zostawia widok w górę przez zbiornik stropowy.
Widok używa zegara prezentacji `RoomScene`, bez `step()`, kolizji, encji,
zapisu i losowań runu. Przy `loadModels=false` nie jest tworzony.
`dispose()` zwalnia wszystkie własne zasoby; cache modeli miejskich pozostaje
niezmieniony. Pozostałe pokoje bez tego pola zachowują dotychczasowe zachowanie.

Dekoracje siedliska (`seatDecoration` w `aquariumModels.ts`) są osadzane
indywidualnie: każda jest w razie potrzeby zmniejszana i przesuwana tak, by
mieściła się we wnętrzu zbiornika (margines od szyb do 25 cm, od lustra wody
do 5 cm, uwzględniając kołysanie) i stała na piasku (`aquariumSandDepth`).

Próba w 30 sekund: `?scene=room-test&room=run13&debug=1`, `god on`, `run clear`,
`tp -15.2 26.4 106 28`, `aquarium time 12`, potem `aquarium time 13`.
Rekin zmienia pozycję; `aquarium time live` przywraca płynną animację.
Run13, podobnie jak run11, jest dostępny przez automatyczny rejestr pokoi
i scenę `room-test`, poza pulami sektora do odbioru przez człowieka.

Opcjonalne `panoramaDropM` obniża podstawę zabudowy i świateł panoramy względem posadzki startowej o podaną liczbę metrów. Domyślne `0` zachowuje dotychczasowy horyzont.

`src/world/roomSchema.ts` rozszerza istniejący schemat F3-01 o walidację
przestrzenną. `loadRoom(data)` sprawdza strukturę i układ przez zod; błędy
zawierają polski komunikat oraz ścieżkę pola (np. `spawnPoints.0`).
`src/world/rooms.ts` eksportuje `loadRoomDefinitions(data)` i mapę
`roomDefinitions`, ładowaną eager przez `import.meta.glob` z
`src/data/rooms/*.json`. Powtórzone id pokoju powoduje błąd zamiast nadpisania.
Dodanie pokoju wymaga wyłącznie nowego pliku JSON.

`roomDefinitions` jest leniwym `ReadonlyMap`: surowe JSON-y wczytuje eager
`import.meta.glob`, ale schemat zod pokoju jest uruchamiany dopiero przy
pierwszym `get`/`values`/`entries` danego pokoju i wynik jest cache'owany
(`keys`, `has`, `size` nie parsują; powtórzone id wykrywane przy tworzeniu).
`loadRoomDefinitions` pozostaje eager (testy). Test `rooms.test.ts` wymusza
parsowanie wszystkich pokoi, więc zepsuty JSON nadal oblewa `npm test`.

## Format i granice

Pokoje i arena przyjmują pola oprawy z `dressingSchema.ts`: `theme`, `signs`,
`lights`, `decals`, `ambientFx`, `decor`. Brak `theme` oznacza `white`, a URL
`?theme=neonStreet` nadpisuje wybór. Wyłącznie identyfikator motywu dopuszcza
camelCase (konieczne dla `neonStreet`); identyfikatory tekstur i modeli nadal
używają małych liter, cyfr i podkreślenia. Błędne kolory i nieznane materiały
są odrzucane. Pozostałe reguły walidacji przestrzennej nie zmieniły się.

Blok może podać `material`: world/concrete/asphalt/metal/facade/trim/glass.
Jawny materiał obowiązuje bryłę zastępczą oraz siatki modelu; bez niego nazwy
materiałów glTF pozostają źródłem stylu. Model `city_*` jest ładowany z
`/assets/models/city/<model>.glb` ze stopami na spodzie bloku. Brak pliku
zostawia bryłę i istniejący collider. `decor` ładuje modele z tej samej bazy,
stosuje `position`, `yaw` w radianach i jednolity `scale`, bez colliderów;
brak pliku pomija dekorację. Ostrzeżenie i nieudany request występują raz na plik.
Szablony GLB i ich geometrie są własnością cache renderu, nie sceny.
`loadModels=false` pomija również dekoracje i modele miejskie, więc RoomScene
działa nadal bez DOM i sieci. W grze `CityDressing` renderuje szyldy, światła,
kalkomanie i efekty otoczenia w pokojach oraz na arenie.

`SceneAtmosphere` przywraca poprzedni motyw i tło przy dispose; parametry deszczu
są dostępne przez `theme.rain` dla modułu VFX. Oprawa nie zmienia symulacji,
osiągalności, spawnu ani przebiegu fal. Scena kontroli: `?scene=neon-test`.

Pola układu `playerSpawn`, `blocks`, `director` odpowiadają arenie. Pokój
dodaje `id`, `name`, `type`, `spawnPoints`, `doors` oraz opcjonalne `maxAlive`,
`minSpawnDistance`, `threatMultiplier`, `props`, `puzzle` oraz `bossEnemy` (tylko
typ boss: id wroga-bossa, włącza tryb bossa w `RoomScene`). Zdrowie dostarcza
stan runu. Dla combat/elite wymagane są co najmniej cztery punkty spawnu.
Każdy pokój ma dokładnie jedne drzwi entry i exit; boss ma tylko entry.
Id drzwi muszą być unikalne w pokoju. Drzwi zajmują przerwy w ścianach;
ich zamykanie i otwieranie realizuje F3-04.

Wygląd drzwi: pole `doorLook` (`blast` domyślnie, `elevator`, `wood`, `shutter`, `vault`,
`clean`, `none` = sama kolizja, gdy mapa ma własną scenografię wejścia). Modeluje je
`src/render/doorView.ts`: ościeże, skrzydła, lampa bursztynowa (zamknięte) lub zielona (otwarte)
i animacja `tuning.render.doorSlideS`. Mapy runu biorą wartość z `tools/arenas/lib/doorLooks.mjs`.
Pokoje symulacji (boss1, boss4) nie rysują drzwi.

Pole `hazards` (opcjonalne): `electric_field` (`position`, `size`, opcjonalny
`cycle {onS, offS, offsetS?}`), `explosive_barrel` (`position`), `laser_gate`
(`from`, `to`, wymagany `cycle`). Id zagrożeń unikalne. Wszystkie punkty obrysu
zagrożenia (rogi pola, końce lasera, ±0,4 m dla beczki) muszą leżeć na podłodze.
Punkty gracza i spawnów nie mogą leżeć w polu elektrycznym ani w odległości
≤ 1 m od odcinka lasera (dla pola: połowa rozmiaru + 1 m); beczek to nie dotyczy.
Zachowanie zagrożeń: [hazards.md](hazards.md).

## Zagadka z Chwytem (F3-19)

Każdy pokój typu `puzzle` definiuje jeden ruchomy obiekt z pozycją środka,
rozmiarem i masą. `puzzlePlate` zalicza ustawienie skrzyni przy podłodze
w obrębie pierścienia płyty. `puzzleLaser` zalicza przecięcie odcinka
wiązki przez collider osłony. Id bramki wskazuje hazard w tym samym pokoju.
Obiekt jest celem Chwytu. Można go również popchnąć kapsułą gracza podczas
chodzenia, także bez mocy w ekwipunku. Oba cele trzeba utrzymać przez
`tuning.puzzle.confirmS`. Tolerancja wysokości płyty (`plateClearanceM`),
masa pchania (`pushMassKg`) i tłumienie obiektu (`objectDamping`) są w lil-gui
w sekcji `puzzle` i działają na żywo (odczyt co krok symulacji). Czas pokazania
wyniku w runie to `resultHoldS`. Kolory obiektu i płyty pochodzą z materiałów
motywu (`neon_amber` / `neon_green`), bez czerwieni. Walidacja danych odrzuca
obiekt nachodzący na blok układu lub zbyt blisko punktu startu.

W śluzie wagowej Kurogane jasna skrzynia stoi na polu podajnika. Strzałki
prowadzą pod bramownicę i dalej do północnych drzwi. Pasy boczne i narożniki
wyznaczają tor o szerokości 4,4 m i długości 9,2 m. Opcjonalne `puzzle.workArea`
sprawdza położenie środka ładunku. Kiedy swobodna skrzynia opuści tor, trafi
na dach lub wypadnie pod posadzkę, wraca na pole podajnika. Podczas przenoszenia
gracz zachowuje Chwyt. Powrót czeka na puszczenie skrzyni i zwolnienie pola.
Kolejna próba zachowuje stan gracza i zamknięcie bramy.

W kanale kalibracji Kurogane dwie szyny prowadzą osłonę do poprzecznego pasa
między głowicami lasera. Przewód od zachodniego filara dochodzi do rygla śluzy.
Przejście w przerwie cyklu ani przeskoczenie promienia nie otwiera drzwi.
Osłona działa na całym odcinku wiązki. Poza nim swobodna osłona wraca
z bocznego stanowiska lub znad okapu według tych samych zasad `workArea`
co skrzynia w śluzie wagowej.

Sprawdzenie w 30 sekund:

1. Otwórz `?scene=puzzle-test&debug=1`. Przytrzymaj F na skrzyni, patrz lekko
   w dół i dojdź tak, by skrzynia przez chwilę pozostała nad pierścieniem.
2. Otwórz `?scene=puzzle-test&room=puzzleLaser&loadout=classic&debug=1`.
   Podejdź do osłony od strony wejścia i popchnij ją w poprzek wiązki.
   Sprawdź, czy obiekt reaguje płynnie, a laser gaśnie w chwili przecięcia.
3. W świeżym pokoju naciśnij M (akcja `map`), by pominąć zagadkę.
   Komenda `puzzle status` pokazuje pozycję obiektu, aktywację celu i wynik.

Schemat `arena` (opcjonalny): `points` 3–5 punktów z kolejnymi
id od `A`, `radiusM > 0`; `batchCellM`, `navigationCellM`, `navigationClearanceM`
wymagane; `navigationMaxRiseM`, `navigationHeadroomM` opcjonalne (wymagane przez
nawigację warstwową, gdy są bloki `walkable`); `maxAlive` całkowite
≤ `tuning.modes.conquest.maxAlive` (12); `enemyTickets` całkowite > 0;
`spawnRing {minM, maxM}` z `maxM > minM`; `spawnPoints` ≥ 4 pozycji `{x, y?, z}`;
`water {shoreZ, y, color #rrggbb}`; `exclusive`. Bloki mają też `walkable`
(powierzchnia nawigacji) i `visible` (false = tylko collider).

Podłogą jest blok, którego górna powierzchnia leży na `playerSpawn.y`
(porównanie dokładne, bez tolerancji — wartości liczbowe w JSON muszą się zgadzać bitowo).
Obrysy takich bloków wyznaczają dozwolony obszar XZ bez nowego pola kontraktu.
Bloki wystające ponad tę płaszczyznę i przecinające ją są przeszkodami;
sama podłoga nie blokuje spawnów. Punkty gracza i wrogów muszą leżeć
na podłodze i poza zamkniętymi obrysami przeszkód. Walidacja dotyczy płaskich
układów F3, bez nawigacji wielopiętrowej, skoków ani promienia kapsuły.

## Osiągalność

Flood fill używa komórek 1 × 1 m na globalnej siatce XZ (indeks punktu to
`floor(x), floor(z)`) i czterech sąsiadów, bez przechodzenia po skosie.
Cała komórka musi mieścić się w obrysie jednego bloku podłogi.
Przecięcie wnętrza komórki z przeszkodą blokuje komórkę, również dla cienkich
ścian. Jest to konserwatywny test układu: przejścia i miejsca spawnu należy
projektować z wolną komórką 1 m. Wszystkie punkty spawnu muszą znajdować się
w obszarze osiągalnym od komórki gracza. Drzwi i props nie są przeszkodami
tego testu: drzwi zmieniają stan, props nie określają rozmiaru kolizji.
Walidacja nie używa Three.js, DOM ani losowości.

## Pokoje sektora Kurogane Arms (F3-12)

Pule `roomPools` w `src/data/sectors/kurogane.json`:

| Typ    | Pokoje                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| combat | `run1` (magazyn), `run2` (galeria Atrium Nova), `run3` (laboratorium), `run4` (biurowiec), `run5` (przychodnia), `run6` (nocny targ), `run7` (leśna rezydencja pułkownika Kurogane), `run8` (elektrownia fuzyjna Helios-IV z neutralnymi naukowcami), `run9` (stacja maglevu), `run10` (hala „Skład 7”), `run11` (Akademia Kurogane), `run12` (stacja Wektorium z ekipą TV), `run13` (oceanarium Nereida), `run14` (blok penitencjarny Panoptykon), `run15` (klub PULS), `run16` (stacja metra Rondo Zenit), `run17` (krypta danych Kurogane Arms), `run18` (koszary Kurogane Arms), `run19` (biosfera Eden-7). Losowanie wyklucza powtórki w runie. |
| elite  | `run1`–`run19` (węzeł elitarny losuje mocniejsze fale na tych samych mapach)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| shop   | `noodleShop`, `shopRoom` (bez spawnów, bez fal)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| rest   | `restRoom`, `rooftopRest` (bez spawnów, bez fal)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| puzzle | `puzzlePlate`, `puzzleLaser` (bez spawnów i fal)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| boss   | `bossRoom` (tylko drzwi entry, 6 spawnów, `bossEnemy: securityChief`, bez fal — F3-17)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

Dawne pokoje walki (`combat*`, `alley*`, `elite*`, `plazaHolo`) są tymczasowo poza pulami;
wrócą po przebudowie według wzorca `run1` ([../maps/run1.md](../maps/run1.md)). Pokoje `combatSubstation`,
`combatLaserYard`, `combatFloodedTunnel` i `eliteChemPlant` mają `hazards`
([hazards.md](hazards.md)). `alleyUnderpassMission` (combat, 8 spawnów,
`electric_field`) nie jest w żadnej puli sektora: id kończące się na `Mission`
wchodzi do losowania tylko w misji (jej `roomPools`) albo jako pokój stały.

### Losowanie pokoju dla węzła (`RunScene.chooseRoom`)

Kolejność reguł (determinizm: wynik zależy tylko od seeda runu i id węzła):

1. Węzeł z `fixed` (mapa misji) bierze pokój `fixed.roomId`; nieznany id to błąd.
2. Pula: `roomPools` misji z `type` zgodnym z węzłem i `fromLayer ≤ warstwa ≤
toLayer` (pierwszy pasujący wpis), inaczej `roomPools[typ]` sektora, inaczej
   wszystkie pokoje tego typu z `roomDefinitions`. Id spoza `roomDefinitions` w puli to błąd.
3. Filtr: odpada `arena.exclusive` oraz (poza misją) id kończące się na `Mission`.
   Jeśli nic nie zostaje, kandydaci to wszystkie pokoje `combat` po tym samym
   filtrze. Węzeł `puzzle` wymaga układu z definicją zagadki.
4. Kandydaci sortowani po `id` (`localeCompare`), potem
   `new Rng(seed runu).fork('room-layout:<nodeId>').pick(kandydaci)` — jedno
   losowanie z osobnego strumienia, więc nie przesuwa innych strumieni.
5. Bez powtórek w runie: z kandydatów wypadają pokoje wszystkich wcześniej
   odwiedzonych węzłów ścieżki (`visited` przed bieżącym węzłem). Gdy pula się
   wyczerpie, wypada tylko pokój poprzedniego węzła (bez powtórki pod rząd), a gdy
   i wtedy nic nie zostaje — losowana jest cała pula (pula jednoelementowa działa
   jak dotąd). Pokoje wcześniejszych węzłów liczą się tą samą regułą
   od początku ścieżki (`pickRoomChain` w `src/world/roomChain.ts`, czysta funkcja:
   seed + lista węzłów + kandydaci węzła + kolejka z punktu 6), więc po
   wczytaniu wynik jest identyczny. Sklep lub odpoczynek między walkami przerywa ciąg.
6. Bez powtórek między runami: mapa walki, elity lub bossa po wejściu trafia na koniec
   kolejki `MetaState.recentRooms` (do 64 id, bez duplikatów) i nie wraca przez
   `tuning.run.mapRepeatWindow` (15) kolejnych losowań. W małej puli odpada tylu ostatnich,
   żeby zostały co najmniej dwie mapy: przy 6 bossach blokowane są 4. Porzucony run też się liczy.
   Run dostaje kopię kolejki na starcie (`RunState.recentRooms`), dlatego wczytanie i powtórka dają
   te same mapy. Kolejki nie używają: misje, tryby areny, wyzwanie dnia i seed wpisany ręcznie
   (ma dać każdemu te same mapy). Kryjówka i „Nowy run” oznaczają seed z losu parametrem
   `randomSeed=1`. Mapa zagrana z wpisanego seeda też trafia do kolejki.

## Mapy Neon Noir

Pokoje w motywie `neonStreet` (uliczki miasta nocą) dopisane do pul sektora Kurogane Arms.
Podłoga to bloki z górą na y = 0, budynki to wysokie bloki `facade` za krawędzią podłogi,
oprawa (napisy, hologramy, światła, naklejki, efekty, dekoracje) w polach z `dressingSchema.ts`.

| id               | Typ   | Wymiary (użyteczne) | Idea                                                                                                                                                       |
| ---------------- | ----- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `alleyUnderpass` | elite | 68 × 120 m          | zalana stacja metra: plac z wieżą zegarową, perony i tory w wodzie (−1,4 m), wagon, kładka, hala północna z antresolą (4,5 m); kałuże pod napięciem; rain  |
| `eliteChemPlant` | elite | 80 × 110 m          | zakład chemiczny: zbiorniki, estakady rurociągów, kładki serwisowe (3,6 i 7,2 m), toksyczne kałuże i beczki (hazardy); landmark: płuczka smogu 24 m; smog  |
| `eliteCourtyard` | elite | 84 × 104 m          | dziedziniec korporacji: kolumnada, holograficzna fontanna, ogrody z żywopłotów, tarasy biurowe (3,6 i 7,2 m); landmark: wieża z ekranem 40 m; clearNight   |
| `eliteFoundry`   | elite | 90 × 100 m          | odlewnia: piece z żarem, hałda żużla, kominy, kładki (4,2 i 8,4 m), bramki laserowe i beczki; landmark: kadź z ciepłą poświatą; ashfall                    |
| `eliteHall`      | elite | 84 × 112 m          | hala dworca zimą: hala kas pod dźwigarami, antresola (4,8 m), perony i tory w rowach (−1,2 m) z wagonami maglev; landmark: wieża zegarowa; snow            |
| `plazaHolo`      | elite | 84 × 100 m          | plac reklam: projektory holo, trybuny amfiteatru (2,4 i 4,8 m) z rampami, pawilony, ściana ekranów; landmark: ściana ekranów 24 m; clearNight              |
| `noodleShop`     | shop  | 10 × 14 m           | spokojna uliczka z budką `city_stall` (terminal sklepu), ciepłe światła i lampiony, napisy ramen/noodles/bar_mleczny, hologram makaronu; bez spawnów i fal |
| `rooftopRest`    | rest  | 14 × 14 m           | dach z murkami 0,8 m i szklanymi osłonami, antena, generator, widok na panoramę miasta i hologramy na sąsiednich budynkach; bez spawnów i fal              |

Scena kontroli: `?scene=room-test&room=<id>` (pokoje shop/rest nie mają spawnów, więc
`room-test` wymaga do nich tymczasowej kopii z jednym spawnem).

## Dane i sprawdzenie

`combatYard` i `combatPillars` (pierwsze pokoje F3; `combatYard` jest dziś areną runu, a testy loadera używają jego dawnej wersji z `tests/unit/fixtures/legacyYard.json`) miały podłogi 24 × 24 m, pięć punktów spawnu,
wejście od południa i wyjście na północ. Dziedziniec ma asymetryczne osłony
i dwa filary, hala cztery filary i osłony przy bocznych trasach.
Liczby limitów i odległości spawnu oraz geometria są w JSON.

`tests/unit/rooms.test.ts` sprawdza dane, glob, granice, kolizje, cienkie ściany,
narożniki, przesunięte układy, drzwi i duplikaty id oraz że glob ładuje
wszystkie pliki katalogu, a pule sektora wskazują istniejące pokoje właściwego
typu i pokrywają typy węzłów mapy. Istniejące testy areny
sprawdzają jej niezmieniony stary schemat. Scena `?scene=room-test&room=<id>`
jest zakresem F3-04; ten moduł dostarcza jej zwalidowane dane.
Do późniejszego playtestu: wejście i wyjście mają być widoczne, osłony powinny
zostawiać czytelne trasy boczne, a wszystkie spawny znajdować się poza geometrią.

## Mapy w motywie neonStreet

| id                 | typ    | wymiary   | idea                                                                                                                                         |
| ------------------ | ------ | --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `alleyMarket`      | combat | 84 × 76 m | nocny targ pod estakadą (pokład na 10 m, filary), stragany jako niskie osłony, pasarela na 4 m z rampami, lampiony; rain                     |
| `alleyBackstreet`  | combat | 68 × 88 m | zaplecza knajp: zaułki, garaże z dachami (3,2 m) i taras (6,4 m) połączone rampami, wieża z szyldem makaronu; rain                           |
| `alleyCrossing`    | combat | 88 × 80 m | skrzyżowanie: plac z kioskami i wrakami, hologram na maszcie, zejście do przejścia podziemnego (−3,2 m), taras kawiarni (3,4 m); drizzleWind |
| `combatSubstation` | combat | 80 × 88 m | podstacja: pola transformatorów, łuki elektryczne (hazard), estakada kablowa i dachy rozdzielni (4 m); landmark: pylon HV 30 m; rain         |
| `combatWarehouse`  | combat | 80 × 90 m | automatyczny magazyn: regały z alejkami, ładownia pod suwnicą (cele M03 w (0, 0) i (0, −10)), stosy kontenerów, antresola (4 m); smog        |
| `combatYard`       | combat | 90 × 80 m | złomowisko: hałdy wraków, prasa, dwie hałdy-szczyty (3,2 i 4,8 m), dźwig złomowy; cele M01 w (0, 0) i (10, 0); ashfall                       |

Pokoje `alleyBackstreet`, `alleyCrossing`, `alleyMarket`, `alleyUnderpass` oraz (partia C) `combatSubstation`, `combatWarehouse`, `combatYard`, `eliteChemPlant`, `eliteCourtyard`, `eliteFoundry`, `eliteHall` i `plazaHolo` (tabele wyżej)
zostały przebudowane na większe areny runu (70–130 m, ≥ 3 500 m², 3–5 stref, ≥ 2 poziomy
połączone rampami, ≥ 10 spawnów, odrębna pogoda i landmark); id, typ, drzwi i dyrektor
są bez zmian, `maxAlive` combat 9–10 / elite 11–12. Powstają z generatorów
`tools/arenas/run/<id>.mjs` i profilu `run` ([arena-generators.md](arena-generators.md)).
Pozostałe pokoje runu (partia B) są przebudowywane według `briefs/areny.md`.

## Opcjonalna pogoda i metadane areny

Pokój może wskazać `weather: <id>`; brak zachowuje pogodę motywu. `arena` zawiera
punkty przejęcia, opcjonalne odrębne spawny trybu, wielkość komórek scalania
i nawigacji oraz margines przejścia. `arena.exclusive` rezerwuje port dla trybów
areny, wykluczając go ze zwykłych pul. CombatRing nie jest wyłączany ze zwykłego
runu, a jego zwykłe spawny, geometria i oprawa nie zostały zmienione.
Opcjonalne `blocks[].rotation` (radiany XYZ) obraca render i statyczny collider;
`blocks[].instance` pozwala grupować powtarzalne bryły portu.
Szczegóły: [arenas.md](arenas.md), [weather.md](weather.md).

## Spawn na wyższej kondygnacji (`y`)

`spawnPoints[]` pokoju i punkty fal mają opcjonalne `y` (wysokość stóp). Bez `y` obowiązuje dotychczasowa reguła: punkt na podłodze `playerSpawn.y`, w obrysie podłogi i poza przeszkodami, osiągalny flood-fillem 1 m. Z `y` różnym od `playerSpawn.y` walidator wymaga:

- bloku `walkable: true` (bez obrotu wokół X i Z), którego górna powierzchnia leży na `y` (tolerancja 0,000001 m) i obejmuje `(x, z)`;
- braku innego bloku w korpusie nad punktem, czyli w przedziale `(y, y + 1,8 m]`.

Punkt w powietrzu, poza podestem albo w bloku jest odrzucany. Osiągalność takiego punktu po rampach, schodach i ruchomych schodach nie wchodzi w flood-fill, tylko w `ArenaNavigation` (test w stylu `run1Navigation.test.ts`). Selektor spawnów fal (`selectWavePoint`, `selectWaveSpawn`) liczy zasłonięcie i długość trasy po siatce od faktycznej wysokości punktu, a wróg pojawia się na tej wysokości. Testy: `tests/unit/spawnElevation.test.ts`.

## Materiały galerii

`glass_clear` (`mat_glass_clear`) to przezroczyste szkło (`opacity` w `arenaMaterials.json`, `depthWrite: false`, poświata Fresnela) dostępne jako `block.material` i w modelach glTF; kolizja bloku z takim materiałem jest pełna. Wnętrza galerii (run2) używają `mall_stone_floor`, `mall_terrazzo_inlay` i `mall_acoustic_ceiling` oraz profilu pogody `mallAfterHours`.

### Lica na wspólnej płaszczyźnie

Gdy bryły z różnych materiałów mają nakładające się lica w jednej płaszczyźnie, `separateSeams` (`src/world/blockSeams.ts`) wysuwa mniejsze lico o 2 mm, zanim powstanie siatka. Bez tego powierzchnia migocze przy ruchu kamery. Kolizja zostaje z danych mapy. Działa także dla brył obróconych o ten sam kąt. Modele rozsuwa `tools/maps/separateModelSeams.mjs`, a całość sprawdza `tools/maps/coplanarAudit.mjs`.

## Audyt danych i oględziny

Na mapach `run28`–`run33` generator `fitBodies` dzieli również obrócone obwiednie z `put`. Dopasowuje ukrytą bryłę po kącie, środku i wymiarach modelu ze skalą. Podział wykonuje w osiach lokalnych modelu, po czym obraca i przesuwa środki części. Pozostawia ręczne bryły o innych wymiarach, powierzchnie do chodzenia i wyjątki wskazane przez generator. W łaźni każde skrzydło parawanu ma ciągłą kolizję ze względu na trasę do punktu odrodzenia. Przy ruchomych atrakcjach lunaparku trzeba zachować miejsce na cały zakres ruchu.

Po przebudowie sprawdź `tests/unit/mapAuditA1.test.ts` i testy nawigacji danej mapy. Do `collisionAudit` podaj przez `--probe` katalog z aktualnym wynikiem `playerProbe`. [Weryfikacja zgłoszeń dla run28–33](../maps/audyt-2026-12-29.md) opisuje również ograniczenia pomiarów.

W rezydencji (`run7`), metrze (`run16`), laboratorium (`run25`) i centrum dowodzenia (`run26`) wyposażenie rozmieszczają generatory pomieszczeń. Dodatkowe rozmieszczanie mebli pasami przez całą mapę (`finishRun`) kolidowało z bramkami, krawędzią peronu, kabinami i ekranami. W metrze trzeba zostawić wolną drogę od każdych drzwi do punktu powrotu pasażera na obu peronach.

Po zmianach w układzie mebli uruchom generator danej mapy, np. `node tools/arenas/run/run16.mjs`, oraz `npm test -- tests/unit/mapCritical.test.ts`. Test sprawdza też narożnik serwerowni (`run12`), rampy w biosferze (`run19`) i przejście na nabrzeżu (`run28`). Pułapki sprawdza `node tools/maps/playerProbe.mjs run12 run28`. Punkty z raportu można obejrzeć w `?scene=map-walk&map=run16&debug=1` poleceniem `tp -2.2 7.6 -51 -16 -5`.

`node tools/levels/mapAudit.mjs` podaje liczbę znalezisk dla każdej mapy. Po podaniu id wypisuje ścieżki JSON i współrzędne. Opcja `--json` zwraca pełne wyniki, a `--report` odświeża tabele i listy w raporcie. Test jednostkowy sprawdza osobny limit błędów dla każdej mapy w `tests/unit/mapAudit.baseline.json`. Po usunięciu błędów należy obniżyć odpowiedni limit.

`node tools/screens/mapAudit.mjs bossRoom --tag before` uruchamia serwer i zapisuje dziesięć ujęć PNG. Użycie `--tag after` zapisuje drugą serię w sąsiednim katalogu. Scena audytu korzysta z renderu gry, zatrzymanej symulacji i osobnego zapisu w pamięci. Metodę pomiaru modeli, progi i ręcznie sprawdzone przykłady opisuje [raport audytu](../audits/mapAudit-report.md).

## Bulwar

Walki i elity w obu sektorach (Kurogane i Bulwar) losują z jednej puli `run1`–`run19`: magazyn, galeria, laboratorium, biurowiec, przychodnia (`run5`), nocny targ (`run6`), rezydencja pułkownika (`run7`), elektrownia fuzyjna (`run8`, z neutralnymi naukowcami — `docs/systems/civilians.md`), stacja maglevu (`run9`), opuszczona hala (`run10`), akademia (`run11`), stacja Wektorium (`run12`), oceanarium (`run13`), blok penitencjarny (`run14`), klub PULS (`run15`), stacja metra (`run16`, ruch pociągów — `docs/systems/metro.md`), krypta danych (`run17`), koszary (`run18`) i biosfera (`run19`). Kolejne sąsiadujące walki z tej puli zmieniają mapę. Targ ma 18 miejsc posiłków, w tym dwa na wysokości 4,2 m. Do sprawdzenia trzech zejść i przejść między poziomami służy `?scene=map-walk&map=run6&debug=1`.

Stacja maglevu „Bulwar Północny” (`run9`, poza pulami do odbioru) ma osiem stref i 18 spawnów. W `?scene=room-test&room=run9&debug=1` można przejść między peronami przez środkowy wagon, wschodni wagon lub kładkę na wysokości 4,8 m. Z hali na galerię prowadzą rampa i winda.

Opuszczona hala „Skład 7” (`run10`, poza pulami do odbioru) to jedno pomieszczenie 60 × 84 m z sześcioma strefami H1–H6, osiemnastoma spawnami i profilem pogody `abandonedHall`. Światło dają wyłącznie ogniska (`ambientFx: fire` z `flicker: fire`), zielony szyld wyjścia i trzy snopy zimnego światła z dziur w dachu; lampy sufitowe są martwe. Układ, wdrożenie i odstępstwa: [run10](../maps/run10.md). Podgląd: `?scene=room-test&room=run10&debug=1`.

## Wnętrza przemysłowe

Każdy pokój z `arena` buduje `ArenaNavigation`. Gdy choć jeden blok ma `walkable: true`, siatka powstaje wyłącznie z oznaczonych powierzchni. Oznacz także posadzkę i stopnie albo rampy łączące piętra. W takim układzie `arena.navigationMaxRiseM` określa dopuszczalną różnicę wysokości między sąsiednimi komórkami, a `arena.navigationHeadroomM` wymagany prześwit. Zwykli przeciwnicy naziemni korzystają z trasy do celu podczas pościgu. Przejęcie, Szturm i Kradzież rdzenia używają własnych celów i punktów odrodzenia.

Zwykła fala w pokoju z `arena` wybiera punkt z pierwszej niepustej grupy w tym samym kroku symulacji:

1. Punkty osłonięte z trasą od `minSpawnDistance` do `tuning.arena.waveSpawnMaxDistanceM` (domyślnie 22 m).
2. Punkty osłonięte z dłuższą trasą.
3. Pozostałe osiągalne punkty z trasą co najmniej `minSpawnDistance`, także w kadrze.
4. Punkty odległe w poziomie o co najmniej `minSpawnDistance`. Jeśli wszystkie są bliżej, reżyser losuje z całej listy.

W pierwszych trzech grupach reżyser losuje dwa punkty i wybiera ten z krótszą trasą po siatce, uwzględniając zmianę wysokości. Za osłonięty uznaje punkt poza kadrem lub za przesłoną między okiem gracza a wysokością `waveSpawnSightHeightM`. Posiłki skryptowe misji zachowują reguły scenariusza.

Walidator porównuje wierzch posadzki z poziomem startu z tolerancją 0,000001 m. Komórkę 1 × 1 m może podpierać kilka przylegających płyt. Dla prostokątnego bloku obróconego o ćwierć obrotu wokół Y walidator zamienia szerokość i głębokość obrysu.

Pokój testowy `?scene=room-test&room=indoorTest&debug=1` ma pomost ze stopniami, światło ze stożkiem, profil wnętrza, trzy oznaczenia BHP i profilowaną ścianę. Obejdź przegrodę i wejdź na podest podczas fali, żeby sprawdzić trasę pościgu.

### Reflektor obrotowy

Opcjonalny wpis `setPieces[]` z rodzajem `searchlight` przyjmuje pozycję osi w metrach, bazowy azymut `yaw`, półzakres obrotu `sweepRad` (0…π), kąt skierowania w dół `tiltRad` (0…π/2) i okres pełnego cyklu `periodS` (>0). Lokalny kierunek zerowy to +Z. Soczewka, snop i plama światła śledzą ten sam zegar renderowania. Reflektor jest dekoracją bez kolizji.

Rodzaj `spinner` obraca model miasta `model` wokół lokalnej osi `axis` (`x`, `y` albo `z`) z okresem `periodS` (znak = kierunek); z `swingRad` zamiast obrotu kołysze się o ± ten kąt. `riders[]` rozstawia `count` kopii innego modelu na promieniu `radiusM`: przy osi `y` jadą po okręgu przodem po stycznej, na wysokości `heightM`, z opcjonalnym falowaniem `bobM` / `bobsPerTurn` (konie karuzeli); przy osiach `x` i `z` `upright` trzyma je pionowo (gondole). Element jest kosmetyczny: nie ma kolizji ani wpływu na symulację, więc bryłę i cokół daje statyczna część układu.

Rodzaj `mirror` to krzywe zwierciadła: `panes[]` podaje pionowe tafle (środek, `yaw` lica, `w`, `h` w metrach), `position` punkt wspólnej sondy odbić, a `reflectBox: {min,max}` prostopadłościan wnętrza do korekty perspektywy. Sonda powstaje raz, gdy kamera podejdzie na `tuning.setPieces.mirrorProbeRangeM` i lampy się rozjaśnią, więc odbicie nie pokazuje postaci. Element nie ma kolizji; ramę i bryłę daje układ.

Elementy `shuttle` (model na szynie z ruchomą bryłą pocisków) i `voiceScreen` (ekran, na którym model językowy komentuje walkę) oraz ruch ekranów z `printMotion.json` opisuje `docs/api.md`, sekcja „Szyna, głos modelu i ruchome ekrany”. Przykłady: centrum danych `run31` i muzeum `run33` (`voiceScreen` z `speaker: 'guide'`, przewodnik audio).

Rzut kapsuły Rapiera bywa ślepy, gdy styk leży co do milimetra na osi symetrii ściany bryły (przekątna, środek boku), niezależnie od jej wielkości. Dawniej gracz stojący tam nieruchomo wypadał przez posadzkę. Pilnuje tego `src/physics/moveGuard.ts`: każdy ruch gracza jest sprawdzany i w razie potrzeby liczony ponownie z miejsca przesuniętego o ok. 1 cm, a wrogów i cywilów trzyma jeden promień w dół. Drugi błąd tego rzutu to szew posadzek, np. próg windy: krok ze składową w dół staje w miejscu, więc gracz i wrogowie powtarzają go wtedy na płasko (`tests/unit/elevatorExit.test.ts`). Trzeci to wnęka między dwiema krawędziami przy ruchomej bryle: kontroler zużywa wszystkie iteracje, choć ściany zostawiają wolną drogę. Straż porównuje wynik ze ślizgiem dozwolonym przez kontakty i ponawia krok po odsunięciu o 1 cm. Posadzek nie trzeba dzielić. Sprawdzenie mapy: `node tools/maps/playerProbe.mjs <id> --stand`. Drugim zabezpieczeniem jest `src/world/footing.ts`: gdy gracz mimo wszystko znajdzie się pod całą mapą (`tuning.player.footing.voidM` poniżej najniższej podłogi), wraca bez obrażeń na ostatnie miejsce, w którym stał, a przy powtórnym upadku kilka miejsc wcześniej. Misja `m19` ma własną regułę szybu z obrażeniami i z tej siatki nie korzysta.

Elementy `conveyor` (nośniki na torze: taśma, kolej podwieszana, spirala) i `arm` (ramię robota z chwytakiem) oraz pola `drive` i `solid` opisuje `docs/api.md`, sekcja „Ruchome linie”. Przykład: fabryka chipów `run32`.

Element `waterSurface` ma dwa pola dla basenów i balii: `tint` nadaje wodzie barwę podświetlonej niecki (siła w `tuning.setPieces.waterTintGlow`), a `round` robi z tafli elipsę wpisaną w `size`. Bez nich tafla pozostaje ciemna i prostokątna, jak na stacji metra. Przykład: łaźnia `run30`.
