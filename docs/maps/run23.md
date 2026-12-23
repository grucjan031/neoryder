# run23 — Podziemny czarny rynek

Nielegalny bazar w starej komorze tunelu pod miastem: wysoka hala targowa z łukowymi żebrami, a wokół niej sklepiki, zaplecza i nory przemytników na jednym poziomie. Generator: `tools/arenas/run/run23.mjs`, bryła i wyposażenie `_run23Market.mjs`, modele `_run23Models.mjs` (`blm_*`), tekstury Codexa `tools/textures/blm.py` + `blm-prompts.json`. Motyw i pogoda `blackmarket` (bez opadów, gęsta fioletowa mgła, mokre podłogi).

## Układ (X na wschód, Z na południe)
| Pomieszczenie | Rzut | Wysokość | Treść |
|---|---|---|---|
| Hala targowa | x −14…14, z −8…10 | 7,5 m | dwa rzędy straganów i wysepka lad pośrodku, filary z tagami, lampiony na prętach, zwisające kable, totemy neonowe, holo implantów i androida |
| Nielegalna elektronika | x −28…−14, z −12…0 | 3,8 m | regały elektroniki, stosy kineskopów, lady, dron na ladzie |
| Warsztat implantów | x −28…−14, z 0…12 | 3,8 m | fotele zabiegowe, robot chirurgiczny, stół z rozebranym implantem, parawan |
| Zejście | x −28…−14, z 12…22 | 3,8 m | wejście na mapę po schodach, beczka z ogniem |
| Pokój hakera | x −28…−14, z −22…−12 | 3,8 m | biurko z czterema monitorami, serwery, prycza, terminal z aktami bohatera |
| Magazyn nielegalnych towarów | x −14…4, z −22…−8 | 3,8 m | wyjście z mapy, regały paczek, skrzynie Kurogane, palety, robot AGV |
| Zaplecze handlarzy | x 4…14, z −22…−8 | 3,8 m | stół z planami, szafki, sofa, odsunięty regał z tajnym przejściem |
| Ukryte pomieszczenie | x 14…28, z −22…−12 | 3,8 m | kryjówka ruchu oporu: tablica śledztwa ISKRA, lista poszukiwanych, prycza, kapliczka |
| Handlarz bronią | x 14…28, z −12…0 | 3,8 m | ściana z bronią, stojaki, worki z piaskiem, skrzynia Kurogane Arms i walizka ISKRA |
| Punkt naprawy sprzętu | x 14…28, z 0…12 | 3,8 m | ściana narzędzi, wózek, generator, iskry, rozebrany robot |
| Noclegownia | x 14…28, z 12…22 | 3,8 m | prycze, plandeka, beczka z ogniem, śpiący i zasłabnięty |
| Tunel serwisowy | x 4…14, z 10…22 | 3,8 m | rury, kałuże, kontener na śmieci, ognisko, para |
| Bar przemytników | x −14…4, z 10…22 | 3,8 m | bar z blachy, półka butelek, stoliki na beczkach, automat do gier |

Połączenia tworzą pętle wokół hali: elektronika, implanty, bar, tunel, naprawa i handlarz bronią wychodzą do hali; zaplecze ↔ ukryte ↔ handlarz bronią ↔ naprawa ↔ noclegownia ↔ tunel ↔ bar ↔ zejście ↔ implanty ↔ elektronika ↔ haker ↔ magazyn ↔ zaplecze.

## Przebudowa z grudnia 2026: „Złoty Sum”

Dopracowanie 23 XII: gwiaździsta mozaika na ścianach suchych pokojów i baru (`run23_wall`), mural suma nad halą (`run23_mural`), cztery dywany z układem scalonym (`run23_rug`), jaśniejsze tło (`hemiIntensity` 2,8 → 3,7).

- Nad halą wisi patron bazaru: **lampion Złotego Suma** (`run23_catfish`, 6 m, papier na żebrach, łuski z monet, fioletowe płetwy i wąsy). To główne światło i punkt orientacyjny hali.
- Podziemie odzyskało kolor: szmaragdowe kafle, śliwkowa cegła, żółto-oliwna blacha (`run23_tile`, `run23_brick`, `run23_scrap`, `run23_floor`, `run23_plate`, `run23_ceiling`).
- Gołe ściany zabudowują cztery moduły straganów: zielarz (`run23_wall_jars`), kobierce (`run23_wall_cloth`), radiowiec (`run23_wall_radio`), kapliczka Suma (`run23_wall_shrine`). Rozstawia je `cladding()` przez wspólny `_mapWallKit.mjs`: tylko przy pełnej ścianie i poza drzwiami, spawnami, meblami i planszami.
- Elementy interaktywne: `golden-catfish` (dźwignia na filarze, x 3,5, z 4,9) zrzuca lampion, który ogłusza wrogów i zostaje jako osłona; `tunnel-steam` (zawór w tunelu, x 13,8, z 13) zalewa przejście parą na 5 s; `smuggler-stash` (przycisk w ukrytym pomieszczeniu) otwiera jednorazowy zapas.
- Modele: `tools/blender/sets/run23_bazar.py`.

## Easter eggi
- Graffiti „THE SYSTEM IS LYING” na zachodniej ścianie hali.
- Ukryte, małe „ISKRA LIVES” w zejściu, u hakera i w ukrytym pomieszczeniu.
- „NO GODS, NO MASTERS, NO KUROGANE” na wschodniej ścianie hali.
- Lista poszukiwanych przez Kurogane w ukrytym pomieszczeniu.
- Terminal hakera z aktami bohatera („OBIEKT 0 — POSZUKIWANY PRZEZ KUROGANE”).
- Handlarz bronią z zaplombowaną skrzynią Kurogane Arms i walizką projektu ISKRA.
- Cennik „NIE PYTAJ SKĄD” na zapleczu i w barze.

## NPC
`blmTrader` (handlarze za ladami), `blmClient` (klienci), `blmSmuggler` (przemytnicy), `blmMechanic` (mechanicy), `blmHacker` (hakerzy) oraz bezdomni `squatter*` w noclegowni i tunelu. Ponad 20 osób w kilkunastu wariantach ubrań; przy alarmie uciekają do `hideSpots`.

## Neony
Barwne szyldy ISKRA używają tekstury `iskra_mono` (białe litery). Dwubarwna `iskra` ma bursztynowe litery, które pod fioletowym odcieniem robiły się różowoczerwone, a te barwy są zakazane w otoczeniu (ADR 0006).
