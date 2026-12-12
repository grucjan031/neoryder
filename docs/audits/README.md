# Audyt map i modeli

## Instrukcja dla agentów zrzutów

1. Pomiń punkty z `reproduce.view === 'blind'`. Dla pozostałych otwórz `reproduce.url` z parametrem `debug=1`, zachowując istniejące parametry. Przykład adresu to `?scene=map-walk&map=m15-kamienna&debug=1`.
2. Schowaj panel zasłaniający prawą część kadru poleceniem `await page.addStyleTag({ content: '.lil-gui{display:none!important}' })`.
3. W konsoli gry wykonaj `god`, a następnie dokładne polecenie z `reproduce.console[0]`. Przed zrzutem odczekaj około 30 ticków symulacji.
4. Po przeglądzie całej mapy zapisz wynik poleceniem `node tools/review/ledger.mjs mark <id> --by "<osoba>" --notes "<wynik przeglądu>" --reports <liczba>`. Podaj liczbę zgłoszeń z przeglądu, również gdy wynosi zero.

## AUDYT-Z4 — osiągalność torów

W pełnym audycie 63 map liczba `unreachable` spadła z 71 do 57. Zniknęło 12 wskazań spawnów M15 oraz dwa cele grodzi na M12. Żadna mapa nie zgłosiła `oneWayPit`.

Kolejka do przeglądu zmniejszyła się z 69 punktów na 19 mapach do **57 punktów na 18 mapach**. Jest 50 ujęć `clear` i 7 punktów `blind`. Reguły główne to 44 `noCollisionLargeProp`, 12 `spawnTooClose` i 1 `unreachable`. Pięć bliskich spawnów ma dodatkowo `spawnInView`. [Próbka 20 ujęć z seedem AUDYT-Z3](probka-precyzji.json).

Na M15 podłoga torów leży na −1,60 m. Schody przy x = −13,5 mają stopnie po 0,32 m. Rampa przy x = 38,2 ma nachylenie 31,6°. Obie drogi pozwalają wejść na peron bez skoku. Pod kładkami przy x = −33,6 i 16 prześwit wynosi 1,38 m, a obniżona kapsuła gracza ma 1,00 m. Audyt dopuszcza bezpieczny zeskok do progu z `tuning.missions.pion.fallRecoverM`. Przy sprawdzaniu powrotu uwzględnia zwykły skok, stopnie, rampy i windy. `oneWayPit` ma 100 punktów, gdy z miejsca lądowania brakuje drogi do wysokości brzegu lub dostępnego wyjścia.

Spawn wymaga wolnego miejsca na podłożu i drogi przeciwnika do strefy gracza lub ostrzału tej strefy. Dla strzelca audyt mierzy zasięg i sprawdza oba odcinki od ciała przez wylot broni do gracza. Na M15 strzelcy z (42, 2) i (36, −2) mają otwartą linię na peron z odległości 7,21 m i 7,00 m. Zachodnia wieżyczka z (−40, 2) ma cel na peronie w odległości 10,44 m przy zasięgu 20 m.

| Pozostałe wskazania pełnego audytu   | Ocena z danych                                                                                                                                                                                 |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `arenaConstructionSite doors[1]` (1) | Środek progu przecina betonowy `blocks[31]`. Otwarcie drzwi pozostawia ten kolider.                                                                                                            |
| Wyjścia pięciu innych aren (5)       | Dolna krawędź drzwi jest na −1,5 m przy posadzce na 0 m. Wskazanie wykrywa przesunięcie danych drzwi. Przekroczenie wyjścia przez gracza wymaga osobnego sprawdzenia.                          |
| `run2 arena.points[1]` (1)           | Fałszywy alarm. Przejście wokół ławki w symulacji Rapier doprowadziło gracza na 3,799 m od środka strefy B przy promieniu 4 m.                                                                 |
| M11 (25)                             | Statyczny graf odcina dalszą część kanału. W symulacji Rapier gracz przeszedł od x = 3 do x = 198,95 po otwarciu drzwi serwisowych.                                                            |
| M19 (25)                             | Trzy sterowane misją platformy obsługują wysokości 0, 40, 80 i 130 m. Część pozycji spawnów gra wylicza podczas jazdy. Zgłoszenia statyczne wymagają oceny w stanie odpowiedniego etapu misji. |

Przypadki odtwarzalne są w `tests/unit/mapAuditRules.test.ts`, w tym start M15 zarówno z peronu, jak i z celu `odnoga`, niecka 6 m z drogą powrotu i bez niej oraz stanowisko strzelca za ścianą.

## AUDYT-Z3 — ujęcia do przeglądu

| Wynik                           | Z2 (zapisany raport) |      Z3 |
| ------------------------------- | -------------------: | ------: |
| Błędy pełnego audytu            |                  504 |     287 |
| Ostrzeżenia                     |                 1206 |    1210 |
| Informacje                      |                 6577 |    6638 |
| Punkty w domyślnym pending      |                   91 |      69 |
| Mapy w kolejce / wszystkie mapy |              25 / 63 | 19 / 63 |

1. **Ujęcia.** 60 z 69 punktów ma kadr, 9 otrzymało `reproduce.view: "blind"` i pustą listę komend. Pozycja kamery pochodzi ze składowej spawnu w grafie podłóg, z uwzględnieniem zeskoków i wind. Dystans od oka do celu wynosi 3–7 m. Dla dużego modelu audyt sprawdza jego obwiednię we frustum i może odsunąć kamerę. Parametry odpowiadają domyślnemu FOV gry i formatowi 1280 × 720 skryptu mapInspector. Wysokość oka to `tuning.player.eyeHeight` (1,65 m). Punkt przechodzi test, gdy odcinek od oka do środka ma wolną drogę przez scenę. Audyt testuje obrócone bryły i obwiednie GLB, pomijając własną obwiednię oglądanego obiektu. Scena map-walk nie udostępnia komendy stawiania dowolnego znacznika. Dla spawnów opis wskazuje miejsce w środku kadru i podpowiada, co sprawdzić. `arenaContainerPort decor[221]` ma komendę `tp -7 -93 -90.00 13.02 0`, a bariera `decor[122]` ma `tp 13 55 -155.56 -10.15 0`. Dla `decor[130]` zabrakło potwierdzonego kadru. Test jednostkowy sprawdza 30 losowych punktów, promień Three.js, kierunek z komendy i osiągalną podłogę. Osobne przypadki obejmują duży model, odłączoną wyspę i cel zasłonięty GLB. Dodatkowe sprawdzenie danych końcowego pending (seed `Z3-30`) zaliczyło 30/30 ujęć na 14 mapach.
2. **Duplikaty.** Kluczem kolejki jest mapa i dokładna ścieżka. Punkt zachowuje najwyższy score i tablicę reguł z tej ścieżki. Limit 20 obowiązuje po połączeniu. Baza ma jeden limit `noCollisionLargeProp` dla każdego poziomu. W sekcji `$aliases` stary identyfikator `meshWithoutCollision` wskazuje na limit kanoniczny. Historyczne progi obu nazw są porównywane przez maksimum. Oba przypadki detekcji nadal działają: duża dekoracja bez kolizji oraz model bloku przesunięty poza własny kolider. Dwa liczniki po 206 stały się jednym licznikiem 206. Pasiaste bariery portu pozostały zgłoszone.
3. **Dojście.** `unreachable` spadło z 81 do 71 na 11 mapach. Dla stacji audyt mierzy zasięg od oka w osiągalnym węźle do bryły focus z marginesem gry. Uwzględnia niski kolider krawędzi peronu z przypisanym GLB. W aktualnych danych `hideout stations[0]` ma ID `workshop`, a tablica misji ma ID `missions` w `stations[1]`. Obie stacje przeszły sprawdzenie. Cele misji i stref używają właściwego promienia. Przedmioty zagadek mają zasięg Chwytu i test promienia. Dla spawnów, wyjść i pozycji odrodzenia nadal jest sprawdzane dojście do miejsca. Pozostałe wskazania: 25 na M11, 25 na M19, 12 na M15, 2 na M12, 1 na run2 i 6 przy wyjściach aren (ConstructionSite, ContainerPort, FloodedDocks, Overpass, PowerPlant i RailYard). Otwierane grodzie i stan misji mogą zmienić dojście wyznaczone ze statycznego grafu.
4. **Znaczniki celów.** `objectiveNoMarker` spadło z 1 do 0. Pozycja poziomu ma pierwszeństwo, po niej audyt sprawdza pozycję z definicji misji. Zgłasza brak pozycji, położenie poza obszarem mapy lub we wnętrzu bryły. M18 `wzmacniacz-a` ma prawidłową pozycję. Test negatywny obejmuje brak współrzędnych, punkt za mapą i wnętrze przeszkody. Zmiana definicji celów misji wpływa też na hash rejestru.
5. **Kolejka i próbka.** Reguły główne: 44 `noCollisionLargeProp`, 13 `unreachable`, 12 `spawnTooClose`. Pięć z tych ostatnich ma też `spawnInView`. W Z2 w kolejce były po 34 wskazania obu nazw kolizji, 10 `unreachable`, 12 `spawnTooClose` i 1 `objectiveNoMarker`. Usunięcie par zwolniło miejsca w limicie mapy. Wszystkie 512 pozycji rejestru ma status `audit-ok`. Nowa [próbka 20 ujęć](probka-precyzji.json) obejmuje 10 map: 7 braków kolizji, 7 bliskich spawnów i 6 wskazań dojścia. Seed `AUDYT-Z3`, kolejność według SHA-256 w każdej regule, losowanie warstwowe z punktów `clear`. Jasność i wygląd ujęć czekają na przegląd w grze.

### Sprawdzenia Z3

| Polecenie lub kontrola                         | Wynik                                                    |
| ---------------------------------------------- | -------------------------------------------------------- |
| `node tools/levels/mapAudit.mjs --all`         | 63 mapy, 69,3 s                                          |
| `ledger update`, `update --check`, `status`    | 0 regresji, 512 pozycji audit-ok                         |
| `ledger pending --json`                        | 69 punktów, 19 map, maksimum 20 na mapę                  |
| Porównanie CLI, rejestru i kolejki             | 63/63 mapy zgodne, 20/20 rekordów próbki zgodnych        |
| Testy mapAudit, modelAudit i reviewLedger      | 5 plików, 153/153                                        |
| Cały Vitest, jeden worker                      | 380/380 plików, 4895 zaliczonych, 2 pominięte, 2604,32 s |
| TypeScript, ESLint, Prettier, git diff --check | kod wyjścia 0                                            |

Niezależna kontrola wszystkich 60 ujęć clear na 18 mapach potwierdziła podłoże, drogę od spawnu (także przez jednokierunkowy zeskok), odległość i wolny promień Three.js. Dwa pominięte testy dotyczą pomiaru klatki przez RenderInfoProbe. Środowisko testowe zgłaszało komunikaty jsdom o braku implementacji Canvas 2D. Przegląd jasności i materiałów wymaga zrzutów.

Zmiany Z3 obejmują `src/world/mapAudit{,Layout,Rules}.ts`, katalog map i CLI w `tools/levels`, `tools/review/{inventory,ledger,mapGpu}.mjs`, bazę błędów, testy `mapAudit`, `mapAuditRules`, `mapAuditView` i `reviewLedger` oraz rejestr, próbkę i ten raport w `docs/audits`.

## AUDYT-Z2 — wyniki historyczne

Domyślny `node tools/review/ledger.mjs pending --json` zwraca **91 punktów na 25 z 63 map**. Maksimum w jednej mapie wynosi 20. Wersje oznaczone `shots-reviewed` są pomijane. Zmiana treści mapy przywraca ją do oceny. `audit-ok` oznacza zgodność z bazą CI i może obejmować znane błędy. Modele GLB mają oddzielny rejestr i audyt.

- Kolejka zawiera `error` i `warn` ze `score >= 82`, malejąco według punktacji, do 20 na mapę. `--all` znosi próg i limit. `--include-clean` dołącza nieprzejrzane mapy z pustą listą punktów. Obie flagi można łączyć. Po obejrzeniu mapy użyj `ledger.mjs mark <id> --by <osoba> --notes <wynik> --reports <liczba>`.
- Każdy punkt zawiera pozycję znaleziska, pozycję gracza, regułę, ścieżkę, opis, score, count i `reproduce.console[0]` w formacie `tp x z yaw pitch floorY` z `mapInspector/index.json`. Kamera celuje w znalezisko. W budżetach zachowuje zmierzony kierunek kadru.
- Wagi to 100 dla przechodniości i rozgrywki, 85 dla fizyki, 70 dla spójności i kosztu klatki oraz 55 dla stylu. Wynik mnożymy przez pewność detektora i widoczność. Detektory z miarą, m.in. prześwit, szczelina, penetracja ściany, odległość od spawnu i budżet, wykorzystują wielkość odchylenia. Testy bez kalibrowanej miary mają umowną pewność 0,8, a kategoryczne błędy 1. Widoczność maleje od 1 do 0,5 na odcinku 40 m od punktu osiągalnej nawigacji. Brak linii widoku daje mnożnik 0,35. Ostrzeżenia bez obserwatora lub poniżej 50 punktów przechodzą do statystyki (skalibrowany budżet ma własny próg). Błędy liczą się do CI przy każdej punktacji.
- Łączenie zachowuje główne wskazanie dla jednej reguły i ścieżki w promieniu 3 m, z liczbą składowych w `count`. Ten sam obiekt może mieć osobne ujęcia na odległych końcach. Dlatego pełny audyt może mieć więcej rekordów `info` niż dawnych ostrzeżeń jednej reguły. Aliasy kolizji nadal mają oddzielne wpisy bazowe.
- W tabeli CLI `--all` podaje trzy poziomy. `--all --compare <wynik-Z1.json>` porównuje zapisane znaleziska z bieżącym przebiegiem. Pełny JSON uzyskasz przez `--all --json wynik.json`.

### Wynik według reguły

| Reguła                 | Z1 error | Z1 warn | Z1 info | Z2 error | Z2 warn | Z2 info |
| ---------------------- | -------: | ------: | ------: | -------: | ------: | ------: |
| `blockingTheRoute`     |        0 |     145 |       0 |        0 |       0 |     143 |
| `collisionWithoutMesh` |        0 |      12 |       0 |        0 |      10 |       2 |
| `darkCombatZone`       |        0 |     183 |       0 |        0 |       0 |     182 |
| `decalFloating`        |        0 |      13 |       0 |        0 |       7 |       6 |
| `doorToWall`           |        0 |      87 |       0 |        0 |       0 |      87 |
| `drawBudget`           |        0 |     565 |       0 |        0 |       0 |    2373 |
| `emptyRoom`            |        0 |       3 |       0 |        0 |       0 |       3 |
| `fallOff`              |        0 |    1000 |       0 |        0 |       0 |     580 |
| `floatingObject`       |        0 |     402 |       0 |        0 |     171 |     231 |
| `forbiddenColor`       |        9 |       0 |       0 |        9 |       0 |       0 |
| `lampWithoutFixture`   |        0 |    1147 |       0 |        0 |       0 |    1137 |
| `lightBudget`          |        0 |      13 |       0 |        0 |       0 |      13 |
| `lowHeadroom`          |        0 |     381 |       0 |        0 |       0 |       0 |
| `meshWithoutCollision` |      206 |       0 |       0 |      206 |       0 |       0 |
| `modelFloating`        |        0 |     382 |       0 |        0 |     152 |     230 |
| `modelInModel`         |        0 |     818 |       0 |        0 |      19 |      31 |
| `modelInWall`          |        0 |    1335 |       0 |        0 |       5 |      60 |
| `modelSunk`            |        0 |     286 |       0 |        0 |       0 |      49 |
| `narrowPassage`        |        0 |     234 |       0 |        0 |       0 |     236 |
| `noCollisionLargeProp` |      206 |       0 |       0 |      206 |       0 |       0 |
| `noCover`              |        0 |     139 |       0 |        0 |       0 |     120 |
| `objectiveNoMarker`    |        1 |       0 |       0 |        1 |       0 |       0 |
| `outOfBounds`          |        0 |     219 |       0 |        0 |      10 |     209 |
| `overlap`              |        1 |     345 |       0 |        1 |      19 |      42 |
| `signFacingWall`       |        0 |     348 |       0 |        0 |       2 |      59 |
| `sniperNoLine`         |        0 |       5 |       0 |        0 |       0 |       0 |
| `spawnInView`          |        0 |     313 |       0 |        0 |     176 |      18 |
| `spawnTooClose`        |        0 |     880 |       0 |        0 |     125 |       4 |
| `stairsNoLanding`      |        0 |      10 |       0 |        0 |       6 |       4 |
| `stairsUnderpass`      |        0 |     154 |       0 |        0 |       0 |     309 |
| `trapPocket`           |        0 |      38 |       0 |        0 |       0 |     114 |
| `triangleBudget`       |        0 |       0 |       0 |        0 |       0 |       0 |
| `unreachable`          |       81 |       0 |       0 |       81 |       0 |       0 |
| `zFighting`            |        0 |    2801 |       0 |        0 |     504 |     335 |
| **Razem**              |      504 |   12258 |       0 |      504 |    1206 |    6577 |

We wszystkich 63 mapach porównano liczniki błędów per reguła z bazą Z1. Różnic jest zero. Dla `unreachable` pozostaje 81, ponieważ graf, przechodniość celów i punkty kontrolne zachowują kontrakt Z1. Obie reguły braku kolizji nadal wykrywają po 206 dużych dekoracji bez kolidera przy podstawie. `forbiddenColor` zachowuje 9 błędów z tych samych źródeł materiałów i emisji. Pozostałe dwa błędy to dokładny duplikat i brak znacznika celu. Po scaleniu poprawki Gracjana (7ccede50) baza błędów run1 ponownie wynosi `{}`. W porównaniu z poprzednim Z2 liczba ostrzeżeń na run1 spadła z 29 do 27, a wpisów info ze 102 do 94. Rejestr dla nowego hasha e1e507b6 zawiera 121 wskazań. Żadne nie osiąga progu kolejki.

### Wykluczenia zweryfikowane na próbce Z1

| Reguła                        | Klasa i zachowanie                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| zFighting                     | Ten sam materiał, naklejki, znaki i panele z osobnej warstwy renderu, polygonOffset/noOutline, kolider zamiast modelu oraz lico zasłonięte od strony trasy. Dla różnych materiałów sprawdzana jest wspólna powierzchnia i obserwator po jej przedniej stronie.                                                                                                |
| modelInWall, modelInModel     | Ścienny lub sufitowy montaż, puste ramy, otwarte wagony, rusztowania, bramownice, kable i dozwolona para stół–krzesło. Pomiar używa 27 próbek lokalnej obwiedni po obrocie. Wymagane jest co najmniej 35% objętości modelu, a dla pary modeli mniejszej obwiedni.                                                                                             |
| lampWithoutFixture            | Własny model światła, pobliska oprawa GLB, powierzchnia bloku, sufitu, belki, bryły emisyjnej lub panelu. Odległość jest mierzona do bryły lub płaszczyzny panelu w promieniu 0,6 m.                                                                                                                                                                          |
| fallOff                       | Krawędź poza osiągalną trasą, ciągłość podłogi na jej licu, różnica poniżej 3 m, barierka, edge=open, killPlane lub otwarta platforma przy przystanku windy. Dane wind M19 ograniczają wyjątek w przestrzeni.                                                                                                                                                 |
| spawnTooClose, spawnInView    | Ogólna pula misji wskazywała także przyszłe walki. Obecnie dla strefy box/sphere przyjmowane jest pierwsze wejście trasy nawigacyjnej do wyzwalacza i kierunek podejścia. Brak dojścia i dynamiczny spawn windy pomijają te dwie reguły. Dla pokoju bez wyzwalacza punktem odniesienia jest jego start, dla trybu z osobnym startem używany jest start trybu. |
| drawBudget                    | Jedynie M18 i M19 mają odniesienie do pomiarów GPU Z1. Dla pozostałych map szacunek jest informacją. Bieżący przebieg wykorzystuje zapisane współczynniki regresji.                                                                                                                                                                                           |
| floatingObject, modelFloating | Modele podpierają inne modele po propagacji kontaktu. Szyldy i oprawy uwzględniają zaczepy boczne i sufitowe. Kable są oceniane po końcach, również na złączeniu z odcinkiem zaczepionym o konstrukcję.                                                                                                                                                       |
| modelSunk                     | Kontrola pomija instalacje osadzane i puste obwiednie. Uwzględnia wierzch pomostów i schodów GLB oraz położenie pivotu względem badanej kondygnacji.                                                                                                                                                                                                          |
| lowHeadroom                   | Okładziny, listwy, stoły i panele blisko trasy odpadają, jeśli pod ich obrysem brak kroku trasy na tej kondygnacji. Na obecnych mapach nie zostało wskazanie. Test z belką nad startem nadal wykrywa niski prześwit.                                                                                                                                          |
| signFacingWall                | Wymagany napis lub tekstura szyldu z wyłączeniem samych symboli, np. arrow. Reguła sprawdza zasłonięcie lica na odcinku 0,3 m.                                                                                                                                                                                                                                |
| overlap                       | Poza duplikatami wyklucza osadzone rolety/drzwi, odcinki instalacji, przenikanie pustych ram i struktury modułowe. Dokładny duplikat nadal jest błędem.                                                                                                                                                                                                       |

<details><summary>210 odczytanych wskazań Z1 (po 15 dla każdej z 14 reguł)</summary>

**drawBudget**

- m08-kwarantanna `blocks[122]` asphalt (180, 0, 0)
- arenaRooftops `blocks[530]` canal_stone_wall (-44, 1.71, 116)
- m07-nocny-dyzur `blocks[80]` overpass_concrete (104, 0, 0)
- run4 `blocks[23]` off_polished_granite (-8, 9.6, -20)
- m10-archiwum `blocks[14]` overpass_street (48, 0, 0)
- run8 `blocks[297]` tread_plate (-16, 3.84, -16)
- m08-kwarantanna `blocks[35]` concrete (68, 0, 0)
- run2 `blocks[6]` mall_stone_floor (0, 0, -24)
- run6 `blocks[247]` targ_fish_tiles (12, 0, -8)
- alleyCrossing `blocks[3]` asphalt (28, 0, 4)
- m10-archiwum `blocks[41]` overpass_street (140, 0, -4)
- run7 `blocks[12]` res_arch_concrete (12, 0, 8)
- m07-nocny-dyzur `blocks[82]` overpass_concrete (112, 0, 0)
- m04-ladunek-klasy-k `blocks[76]` asphalt (208, 0, 4)
- arenaRooftops `blocks[526]` canal_stone_wall (-48, 0.57, 116)

**fallOff**

- arenaFloodedDocks `blocks[230]` canal_stone_wall (6.68, 6, 108.12)
- arenaRooftops `blocks[101]` concrete (-33.78, -8, 60.48)
- m18-strojenie `blocks[184]` tread_plate (142.55, 1, -2.32)
- arenaRooftops `blocks[314]` canal_stone_wall (-102.82, 8, -55.5)
- m05-adiutant `blocks[159]` steel_grating (207.97, 3.19, 10.68)
- run1 `blocks[103]` tread_plate (8.68, 3.47, 14.54)
- alleyBackstreet `blocks[24]` concrete (19.18, 6.4, 8.5)
- arenaConstructionSite `blocks[650]` concrete_raw_cast (25.38, 11.17, -39.82)
- arenaConstructionSite `blocks[859]` concrete_raw_cast (61.88, 3.33, -6.82)
- run4 `blocks[21]` off_polished_granite (-1.25, 4.8, -16.68)
- run1 `blocks[642]` steel_grating (-3.68, 3.6, -37.75)
- m18-strojenie `blocks[183]` tread_plate (141.95, 1.2, -2.32)
- run1 `blocks[234]` tread_plate (-4.93, 3.18, -14.06)
- combatCorridor `blocks[0]` paving (-15.5, 0, 44.82)
- combatPlatforms `blocks[49]` metal (-14.32, 3.29, 30.35)

**floatingObject**

- arenaFloodedDocks `decor[168]` city_cable_span (-13, 6, 82.8)
- m01-maszty `decor[0]` city_cable_span (3, 5.44, -0.19)
- arenaPowerPlant `decor[3]` power_hv_pylon (-155, 0, -164)
- noodleShop `decor[2]` city_lantern_string (0.07, 3.67, 1)
- arenaPowerPlant `decor[14]` city_cable_span (141.53, 23.66, -200.23)
- arenaRooftops `decor[169]` city_lantern_string (30.08, -6.34, 5)
- arenaConstructionSite `decor[358]` city_lantern_string (60, 15.26, 9.78)
- arenaRailYard `decor[230]` build_hoarding_fence (0, 0, 98)
- arenaOverpass `decor[145]` build_site_office (82.05, 0, 306.2)
- plazaHolo `decor[107]` city_holo_projector (0, 0.4, 0)
- plazaHolo `decor[78]` city_sign_box (-1.85, 5, 18)
- arenaRailYard `decor[210]` build_hoarding_fence (-200, 0, 98)
- arenaRooftops `decor[130]` city_lantern_string (84, 4.06, 40.58)
- arenaContainerPort `decor[276]` port_warehouse_shell_panel (192, 0, -29)
- arenaRailYard `decor[252]` city_car (212, 0, 105)

**lampWithoutFixture**

- m06-odlewnia `lights[32]` #3d7bff (150, 2.8, 3.4)
- m07-nocny-dyzur `lights[52]` #3d7bff (186, 3.8, 0)
- m05-adiutant `lights[15]` #fff1d6 (92, 4, 6.5)
- run4 `lights[16]` #3d7bff (24, 7, -18)
- m09-brat `lights[20]` #fff1d6 (180, 5, -14)
- arenaOverpass `lights[17]` #fff1d6 (169, 3.55, -81.5)
- m17-przerwa-w-dostawie `lights[2]` #6dff4a (-8, 2, 0)
- arenaPowerPlant `lights[8]` #fff1d6 (7.5, 14.5, -31)
- m15-kamienna `lights[7]` #fff1d6 (2, 4.2, 9.8)
- m07-nocny-dyzur `lights[25]` #ffae1a (112, 3.4, 0)
- arenaOverpass `lights[75]` #fff1d6 (-8, 8.8, -5)
- arenaPowerPlant `lights[54]` #fff1d6 (-161, 1, 104)
- m02-punkt-kontrolny `lights[27]` #fff1d6 (12, 3.8, 0)
- alleyUnderpass `lights[14]` #fff1d6 (23, 7, -26)
- m06-odlewnia `lights[44]` #ffae1a (185, 1.6, 12.4)

**lowHeadroom**

- run6 `blocks[653]` metal (-7.6, 4.2, -24)
- m16-sala-monitorow `blocks[653]` fabric (156.25, 9.73, 1.59)
- run2 `blocks[228]` metal (10.65, 10.4, -18.1)
- run4 `blocks[276]` wood (6.1, 9.6, -16.07)
- run3 `blocks[127]` hivis (-6.5, -1.6, -2.17)
- m14-palacz `blocks[937]` hivis (155.74, 0, 5.68)
- m12-sluza `blocks[483]` metal (62.68, 0, -6)
- run4 `blocks[272]` wood (-2.1, 9.6, -16.07)
- run8 `blocks[374]` neon_amber (18, 9.6, -18.89)
- run3 `blocks[386]` neon_blue (9.63, 0, 9.6)
- run6 `blocks[631]` targ_wood_planks (-16.8, 4.2, -30)
- run6 `blocks[782]` trim (5.8, 3.3, 9.15)
- run6 `blocks[783]` trim (5.8, 2.46, 11.15)
- run7 `blocks[1760]` wood (-12.08, 2.4, -8.3)
- run4 `blocks[582]` light_panel (-1.95, 0, 3.5)

**modelFloating**

- arenaRooftops `decor[7]` city_lantern_string (-31.92, 3.26, 5)
- arenaRooftops `decor[201]` city_cable_span (-67, -4.08, 61.73)
- arenaFloodedDocks `decor[174]` dock_pump_house (-56, -1, -172)
- arenaConstructionSite `decor[357]` city_lantern_string (40, 15.26, 9.78)
- arenaRooftops `decor[170]` city_cable_span (-120.19, -4.56, 5)
- combatSubstation `decor[1]` power_hv_pylon (-48, 0, -10)
- arenaOverpass `decor[143]` build_site_office (201.53, 0, 201.53)
- plazaHolo `decor[103]` city_holo_projector (-8, 0.4, -4)
- alleyMarket `decor[33]` city_lantern_string (-26, 4.46, 0.08)
- arenaRailYard `decor[206]` build_hoarding_fence (-240, 0, 98)
- arenaOverpass `decor[99]` city_cable_span (19, 3.14, 67.81)
- arenaContainerPort `decor[250]` rail_track_straight (-20, -0.4, -118)
- combatSubstation `decor[115]` city_cable_span (-29, 5.34, -8.19)
- arenaContainerPort `decor[276]` port_warehouse_shell_panel (192, 0, -29)
- rooftopRest `decor[5]` city_lantern_string (-7, 3.8, -3.69)

**modelInModel**

- combatCorridor `decor[35]` rail_catenary_mast (10, 0, 10)
- arenaContainerPort `blocks[138]` port_container_20_ochre (-76, 14.1, 85)
- run8 `decor[132]` fus_highbay_light_strip (-34.2, 5.25, -11)
- hideout `blocks[184]` met_vault_rib (24, 9, 0)
- arenaContainerPort `blocks[1468]` port_container_20_ochre (-6.93, 1.3, 22.7)
- arenaConstructionSite `decor[288]` build_scaffold_bay (6.7, 2, -18.75)
- arenaConstructionSite `decor[377]` city_barrier (80, 0, 24.2)
- puzzlePlate `blocks[7]` pillar (-4.55, 2, -2.1)
- arenaContainerPort `blocks[700]` port_container_40_olive (-40.46, 1.3, -40.8)
- arenaContainerPort `blocks[1569]` port_container_20_navy (-67.82, 1.3, 27.57)
- arenaContainerPort `blocks[1448]` port_container_20_olive (-73.68, 1.3, 22.7)
- run1 `blocks[189]` wall_segment (-8, 6.25, -7.71)
- arenaRailYard `decor[196]` rail_snow_drift_long (152, -1, -97)
- arenaContainerPort `blocks[742]` port_container_40_graphite (-107.21, 6.48, -38.37)
- arenaRooftops `blocks[1844]` build_scaffold_bay (-28.75, -12.3, 9.4)

**modelInWall**

- hideout `decor[227]` res_cctv_monitor_wall (4.13, 1.15, -21.2)
- run3 `decor[55]` lab_ceiling_strip (14, 4.45, 10.5)
- eliteFoundry `decor[161]` city_shutter (-44.8, 0, 44)
- run7 `decor[131]` res_chandelier_linear (21, 9.15, -24)
- m07-nocny-dyzur `decor[32]` city_pipe_run (56.5, 0, -5.7)
- alleyMarket `decor[52]` city_street_lamp (-30, 0, -28)
- arenaOverpass `decor[15]` city_overpass_deck (54, 10, -3)
- m19-pion `decor[7]` fus_junction_box (7.18, 38, -6.6)
- run4 `decor[6]` off_facade_mullion (16, 0, 30)
- arenaConstructionSite `decor[1053]` city_door (145.88, 0, -156.75)
- arenaOverpass `decor[27]` city_overpass_deck (27, 21.6, -76)
- run4 `decor[124]` off_facade_mullion (10, 9.6, -14)
- m03-list-przewozowy `decor[111]` dock_mooring_post (228, -2.8, -21.5)
- arenaOverpass `blocks[904]` city_market_stall_canopy_violet (-14, 1.31, 180)
- m03-list-przewozowy `blocks[41]` port_container_20_olive (80.61, 1.3, 15.22)

**modelSunk**

- plazaHolo `decor[195]` city_shutter (-41.8, 0, 14)
- arenaContainerPort `decor[114]` port_ship_stern (-95, 0, 88)
- combatWarehouse `decor[246]` city_pipe_run (-39.7, 0, -35)
- m17-przerwa-w-dostawie `decor[13]` fus_wall_power_busbar (58, 1.1, -10.54)
- eliteCourtyard `decor[110]` city_pipe_run (-41.7, 0, -32.2)
- arenaRailYard `decor[7]` rail_maglev_car_open (66, 0, -10)
- plazaHolo `decor[220]` city_pipe_run (41.7, 0, -0.2)
- hideout `decor[193]` met_escalator (30, 0, 24.42)
- arenaOverpass `decor[55]` build_scaffold_bay (-64, 9.6, -130)
- m11-nadajnik `blocks[331]` city_roof_hvac_unit (127, 0.52, 4.0)
- arenaRailYard `blocks[127]` rail_track_straight (-204, -0.15, 0)
- combatPlatforms `decor[18]` city_pipe_run (-14.5, 0, 30.3)
- arenaPowerPlant `decor[35]` power_turbine_housing (25, 0, -13)
- arenaRailYard `blocks[86]` rail_track_straight (-168, -0.15, -10)
- arenaOverpass `decor[13]` city_overpass_deck (30, 10, -3)

**overlap**

- combatFloodedTunnel `decor[111]` city_street_lamp (30, 0, 6)
- combatSubstation `decor[30]` city_ad_screen (-12, 1.2, -43.8)
- arenaRailYard `decor[148]` rail_snow_drift_long (-104, -1, -97)
- m15-kamienna `decor[121]` bw_targ_paper_lantern_amber (-29.2, 2.4, -12.2)
- combatCorridor `decor[101]` city_door (37.5, 0, -45.85)
- eliteChemPlant `decor[132]` city_shutter (-39.8, 0, -51)
- plazaHolo `decor[26]` city_shutter (-21.8, 0, -48)
- eliteCourtyard `decor[61]` city_door (-29, 0, -51.85)
- arenaRailYard `decor[151]` rail_snow_drift_long (-88, -1, -97)
- combatCorridor `decor[69]` city_pipe_run (39.7, 0, -43.5)
- eliteFoundry `decor[137]` city_door (-44.85, 0, -34)
- m15-kamienna `decor[119]` hw_camp_tent_dome (-30.4, 0, -11.7)
- combatCorridor `decor[128]` city_street_lamp (-33, 0, -42)
- combatSubstation `decor[90]` city_shutter (39.8, 0, -28)
- m18-strojenie `decor[1]` bw_targ_noodle_cart (24, 0, -4.2)

**signFacingWall**

- hideout `panels[270]` tiles (-13.59, 0.62, 16.5)
- hideout `panels[17]` glow (-24, 2.6, -12.44)
- run2 `signs[64]` neon (24.42, 8.85, -7.7)
- hideout `panels[27]` glow (16, 2.6, -12.44)
- plazaHolo `signs[59]` neon (41.85, 5.4, -46)
- arenaConstructionSite `signs[15]` neon (-145.85, 9.64, 11.2)
- run2 `signs[51]` neon (-19.83, 6.85, -16.5)
- hideout `panels[22]` glow (0, 2.6, -12.96)
- arenaConstructionSite `signs[18]` neon (145.85, 13.81, -142.2)
- run2 `signs[101]` holo (20.9, 12.3, -12)
- eliteFoundry `signs[37]` neon (-44.85, 6, -22)
- run2 `signs[22]` neon (24.42, 3.65, -12)
- run6 `signs[33]` neon (50.48, 20, -53)
- run2 `signs[58]` neon (-10.5, 6.85, -26.83)
- plazaHolo `signs[48]` neon (37, 5.4, 49.85)

**spawnInView**

- combatWarehouse `spawnPoints[4]` ? (-16, 0, 20)
- m13-kamerton `encounters[9].spawnPoints[1]` ? (136, 0, -3)
- m02-punkt-kontrolny `encounters[6].spawnPoints[0]` ? (45, 0, 0)
- combatPlatforms `spawnPoints[12]` ? (-3, 0, -20)
- m18-strojenie `encounters[2].spawnPoints[1]` ? (111, 0, -1)
- m02-punkt-kontrolny `encounters[1].spawnPoints[2]` ? (135, 0, 0)
- m06-odlewnia `encounters[4].spawnPoints[3]` ? (167, 0, -4)
- m02-punkt-kontrolny `encounters[4].spawnPoints[1]` ? (123, 0, 5)
- m04-ladunek-klasy-k `spawnPoints[1]` ? (43, 0, 5)
- m07-nocny-dyzur `encounters[3].spawnPoints[1]` ? (196, 0, -3.2)
- alleyBackstreet `spawnPoints[4]` ? (-2, 0, 6)
- combatPillars `spawnPoints[4]` ? (-30, 0, 24)
- combatPlatforms `spawnPoints[9]` ? (-14, 0, 1)
- m18-strojenie `spawnPoints[0]` ? (2, -6, 0)
- m10-archiwum `encounters[3].spawnPoints[1]` ? (198, 0, 3)

**spawnTooClose**

- m01-maszty `spawnPoints[25]` ? (263, 0, 9)
- m16-sala-monitorow `encounters[2].deployment.drone[0]` ? (150, 10.08, -1.65)
- m03-list-przewozowy `spawnPoints[8]` ? (169, 0, -9)
- run9 `spawnPoints[3]` ? (12, 0, 12)
- arenaPowerPlant `spawnPoints[1]` ? (-174, 0, -73)
- m09-brat `encounters[3].spawnPoints[0]` ? (166, 0, 0)
- m13-kamerton `spawnPoints[0]` ? (159, 0, -4)
- m08-kwarantanna `spawnPoints[1]` ? (29, 0, 3)
- combatFloodedTunnel `spawnPoints[3]` ? (18, 0, 34)
- arenaPowerPlant `arena.spawnPoints[26]` ? (-148, -3, 98)
- eliteFoundry `spawnPoints[6]` ? (36, 0, 28)
- arenaOverpass `spawnPoints[2]` ? (-128, 0, 164)
- arenaPowerPlant `arena.spawnPoints[13]` ? (81, 0, -95)
- m08-kwarantanna `encounters[3].spawnPoints[1]` ? (181, 0, 3)
- run4 `spawnPoints[6]` ? (4, 0, -6)

**zFighting**

- run2 `blocks[952]` light_panel (-24.48, 8.8, -12)
- run9 `blocks[158]` stn_wall_tiles (10.09, 4.33, 14)
- m15-kamienna `blocks[1191]` metal (24.02, 3.35, 19.6)
- run2 `blocks[1358]` glass_clear (2.6, 10.72, -31.27)
- m12-sluza `blocks[422]` canal_stone_wall (12, 0.42, -1.72)
- m16-sala-monitorow `blocks[741]` trim (158.56, 11.03, -6.63)
- m13-kamerton `blocks[698]` trim (164, 0.35, -5.5)
- hideout `panels[210]` glow (24.05, 9, 16)
- run9 `blocks[344]` metal (10.23, 2.1, -1.54)
- run9 `blocks[1124]` metal (21.6, 1.85, -29.13)
- m10-archiwum `blocks[353]` neon_green (165.5, 23, 25)
- run1 `blocks[285]` trim (-4.24, 4.12, 5.94)
- run7 `blocks[1517]` res_arch_concrete (-4, 9, -30)
- arenaContainerPort `blocks[749]` port_container_20_navy (-67.82, 1.3, -38.37)
- run7 `blocks[2161]` res_dark_walnut (2.44, -4.79, 26.6)

</details>

### Próba precyzji

Próbkę wylosowano przed nadaniem poziomu statystycznego regułom poniżej 50%. Po scaleniu run1 powtórzono losowanie dla wszystkich reguł z tym samym seedem. Spośród 140 punktów 121 zachowało regułę, mapę, ścieżkę i komendę tp. Dla 19 nowych punktów oceniono element i sąsiednią geometrię. Licznik oznacza potwierdzenia na podstawie danych. Przypadki nierozstrzygnięte zostają w mianowniku. To dolne oszacowanie odsetka wskazań wymagających obejrzenia, z rozdzielczością 10 punktów procentowych. Użytkownik weryfikuje je na zrzutach. Obecny plik próbki zawiera ujęcia Z3.

| Reguła               | Potwierdzone | Ocena | Kryterium i brakujące dane                                                                                                                                      |
| -------------------- | -----------: | ----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `blockingTheRoute`   |         0/10 |    0% | Dwie przeszkody użytkowe ograniczają ruch kapsuły na przejściu. Szczelina montażowa przy fasadzie lub pomiędzy warstwami dekoracji odpada.                      |
| `doorToWall`         |         0/10 |    0% | Wadliwe dojście po stronie rozgrywki. Drzwi entry/exit łączą pokoje i mogą otwierać się poza lokalny obrys.                                                     |
| `fallOff`            |         3/10 |   30% | Spadek co najmniej 3 m przy użytkowanej krawędzi. Porównanie z kolejnymi stopniami, krawędzią mapy i otaczającą konstrukcją.                                    |
| `floatingObject`     |         8/10 |   80% | Oceniono zgłoszony koniec lub szyld. Wyraźna luka do wszystkich potencjalnych podpór potwierdza problem. Sąsiedni przewód i małe odsunięcie pozostają niepewne. |
| `lampWithoutFixture` |         0/10 |    0% | Potrzebne są przesłanki, że światło reprezentuje widoczną lampę. Dekoracyjne doświetlenie ma prawo działać w oddaleniu od siatki emitera.                       |
| `modelFloating`      |         7/10 |   70% | Oceniono koniec przewodu lub podstawę modelu względem sąsiedniej geometrii. Bliskość połączonego odcinka wymaga sprawdzenia mocowania.                          |
| `modelSunk`          |         0/10 |    0% | Podstawa musi przenikać właściwą powierzchnię chodzenia. Wierzch GLB pomostu obejmujący jego obrzeże oraz podłoga wyższej kondygnacji są niewystarczające.      |
| `narrowPassage`      |         0/10 |    0% | Przesmyk pomiędzy funkcjonalnymi przeszkodami na poziomie gry. Pominięto styki ścian, okładzin i wyposażenia montowanego na ścianie.                            |
| `noCover`            |         0/10 |    0% | Potrzebna jest odsłonięta pozycja gracza podczas faktycznej fali. Sam wpis w puli wrogów i punkt dojścia nie ustalają obu pozycji.                              |
| `spawnInView`        |         8/10 |   80% | Jawne spotkanie z wejściem w strefę, odtworzonym kierunkiem podejścia i wolną linią widoku. Dla pul ogólnych moment odrodzenia wymaga potwierdzenia.            |
| `spawnTooClose`      |         8/10 |   80% | Odległość od pierwszego wejścia w jawny wyzwalacz do punktu przeciwnika poniżej minimum. Pula pokoju pozostawia moment startu niepewny.                         |
| `stairsUnderpass`    |         0/10 |    0% | Dane muszą wskazywać niepożądane obejście przeszkody. Ulica pod estakadą i wolny prześwit pod otwartym biegiem same nie wskazują usterki.                       |
| `trapPocket`         |         0/10 |    0% | Potrzebne jest miejsce lądowania oraz brak drogi powrotu gracza, także po schodach, przez skok lub windę. Sam graf chodzenia tego nie przesądza.                |
| `zFighting`          |         5/10 |   50% | Dwa różne materiały pokrywają widoczne lico. Dodatkowa obudowa GLB lub szkło w warstwie krawędzi pozostawia niepewność co do artefaktu.                         |

Dziewięć reguł poniżej 50% zachowuje pomiary jako `info`. Ich powrót do kolejki wymaga odpowiednio odróżnienia celu przejścia od szczeliny konstrukcyjnej, semantyki drzwi między pokojami, danych o upadku i powrocie gracza, rozróżnienia lamp fizycznych i świateł wypełniających, powierzchni nośnej GLB, aktywnej pozycji gracza w walce lub oznaczenia zamierzonego przejścia pod rampą.

### Weryfikacja Z2

| Sprawdzenie                                                                                    | Wynik przebiegu                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node tools/levels/mapAudit.mjs --all --compare <JSON Z1> --output <JSON Z2>`                  | 63 mapy w ok. 51 s, 504 error, 1206 warn, 6577 info                                                                                                                                                              |
| Porównanie zbiorów błędów po (mapa, reguła, ścieżka)                                           | Z1 i Z2 po 504, 0 dodanych i 0 brakujących. Baza zgodna dla 63/63 map.                                                                                                                                           |
| `node tools/review/ledger.mjs update`, potem `status`                                          | Zmienione 1/512 (run1), regresje 0. 63 mapy i 449 modeli mają status audit-ok.                                                                                                                                   |
| `node tools/review/ledger.mjs update --check`                                                  | Zmienione 0/63, regresje 0.                                                                                                                                                                                      |
| `node tools/review/ledger.mjs pending --json`                                                  | 91 punktów na 25 mapach, maksymalnie 20. Pozostałe 38 map pominiętych.                                                                                                                                           |
| `pending --all --include-clean --json`                                                         | 63 mapy, 1710 punktów, maksymalnie 99 na mapę. Trzy mapy mają pustą listę. W kolejce zero rekordów info.                                                                                                         |
| Audyt formatów i kamery                                                                        | Dla wszystkich wyników score w zakresie 0–100, dodatni count, poprawny skład polecenia tp i pozycja kamery. Azymut do celu sprawdzony niezależnie dla ujęć innych niż budżety i o niezerowym dystansie poziomym. |
| `npx vitest run --configLoader runner --maxWorkers=1` dla mapAudit*, modelAudit i reviewLedger | 4 pliki, 149/149 testów, 53,81 s                                                                                                                                                                                 |
| Pełny `npx vitest run --configLoader runner --maxWorkers=1 tests/unit` po scaleniu run1        | 379/379 plików, 4891 zaliczonych, 2 pominięte, 0 niepowodzeń. Czas 2520,22 s.                                                                                                                                    |
| Sprawdzenie próbek i tabel względem plików JSON z audytów                                      | 210/210 historycznych wskazań Z1 i 140/140 aktualnych ocen Z2 zgodnych z wynikami.                                                                                                                               |
| `npx tsc --noEmit`, ESLint dla zmienionego TS/JS, Prettier dla kodu, dokumentacji i JSON       | Kod wyjścia 0 dla każdego sprawdzenia.                                                                                                                                                                           |
| Testy mutacyjne na pięciu celowych zmianach                                                    | Testy wykryły 5/5 mutacji. Zmieniano wyłącznie transformację w pamięci Vitest dla ułamka objętości, promienia grupy, kalibracji GPU, warstwy naklejki i progu odległości spawnu.                                 |

Pierwsze ujęcie domyślnej kolejki prowadzi do wyjścia na `arenaConstructionSite`. Reguła `unreachable` wskazuje `doors[1]`, wynik 98, komenda `tp 117.5 100.5 -75.3 -40.0 0`. Kamera stoi po stronie dojścia.

W Z2 zmieniły się `src/world/mapAudit{,Layout,Rules}.ts`, oba polecenia CLI, `tests/unit/mapAuditRules.test.ts`, `tests/unit/reviewLedger.test.ts`, rejestr i dokumentacja audytu. Nowym plikiem jest `probka-precyzji.json`. Statyczny audyt przybliża drogę wejścia do spotkania i widok z punktów nawigacyjnych. Geometrię modeli mierzy obwiedniami. Wyniki precyzji odnoszą się do danych i wymagają porównania ze zrzutami.

## Materiał archiwalny Z1

Poniższe wyniki i opis kolejki dotyczą wersji sprzed Z2.

Po zmianie mapy uruchom `npm run review:changed`. Rejestr porównuje SHA-256 z ostatnio zapisaną wersją. W mapach normalizuje kolejność kluczy obiektów, zachowując kolejność elementów tablic. Dla modeli liczy skrót bajtów GLB.

| Polecenie                                                                                                     | Wynik                                                                       |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `node tools/levels/mapAudit.mjs --all`                                                                        | Wszystkie znaleziska oraz liczby według mapy i reguły                       |
| `node tools/levels/mapAudit.mjs --all --json wynik.json`                                                      | Pełny wynik do pliku. Samo `--json` zapisuje JSON na stdout                 |
| `node tools/levels/mapAudit.mjs run1 --rule lowHeadroom`                                                      | Jedna mapa i klasa znalezisk                                                |
| `node tools/levels/mapAudit.mjs --changed`                                                                    | Mapy o hashu innym niż w zapisanym rejestrze                                |
| `node tools/review/modelAudit.mjs`                                                                            | Statystyka dla wszystkich GLB                                               |
| `node tools/review/ledger.mjs update`                                                                         | Ponowne obliczenie hashy, audyt nowych wersji, aktualizacja rejestru        |
| `node tools/review/ledger.mjs status`                                                                         | Status i liczba znalezisk każdego zasobu                                    |
| `node tools/review/ledger.mjs pending --json`                                                                 | Kolejka przeglądu z punktami podejrzanymi dla map i znaleziskami dla modeli |
| `node tools/review/ledger.mjs mark run1 --by Gracjan --notes "Sprawdzono dach i klatkę schodową" --reports 2` | Potwierdzenie obejrzenia aktualnej wersji oraz liczba zgłoszeń człowieka    |

Wynik `audit-ok` oznacza, że liczba błędów każdej reguły mieści się w bazie danej mapy. Ostrzeżenia pozostają w kolejce. Zmieniona treść unieważnia wcześniejsze `shots-reviewed`. Udany automat może od razu podnieść status do `audit-ok`. Gdy wykryje regresję, pozostawia `unreviewed`. Flaga `update --check` sprawdza progi bez zapisywania pliku. Test jednostkowy porównuje liczby błędów także w dół, aby usunięcie usterki wymagało obniżenia bazy. Mapy z zerem błędów mają pusty obiekt w bazie. Brak klucza reguły oznacza zero.

`review:changed` zapamiętuje identyfikatory zmienionych map przed zapisem rejestru. Po aktualizacji wyświetla wyniki tych map i całą kolejkę. Proponowane lokalne hooki `post-merge` i `post-checkout` mogą uruchamiać to samo polecenie. CI wykonuje tylko sprawdzenie rejestru.

## Odtworzenie i współpraca z mapInspector

Pole `position` wskazuje cel ujęcia, a `player` punkt pod stopami gracza. Przy `reproduce.view === "blind"` pomiń zrzut. Lista komend jest wtedy pusta, a opis podaje przyczynę. Dla `clear` otwórz `reproduce.url` i wykonaj komendy w kolejności z listy. W buildzie produkcyjnym dodaj do URL-a `&debug=1`. Pokoje i misje obsługują `tp x z yaw pitch floorY`. Kryjówka używa `hub tp x z yaw pitch`, a scena `arena` używa `tp x z yaw pitch`. Te dwie sceny dostają ujęcia na wysokości podłogi spawnu.

Automatyzacja zrzutów może wczytać stdout `ledger.mjs pending --json`, wybrać wpisy typu `map` i przejść przez `points`. Pole `rule` podaje regułę o najwyższej punktacji, a `rules` obejmuje wszystkie wskazania warn/error dla tej ścieżki na mapie. Dla mapy bez punktów agent może użyć zwykłych punktów skryptu. Obecny `mapInspector` sam nie importuje tej kolejki. Przy ręcznej obsłudze agent bierze z niej identyfikatory, uruchamia np. `node tools/screens/mapInspector.mjs run1 --shots-only` i sprawdza podejrzane pozycje komendami `tp`. Dopiero po obejrzeniu wykonuje `mark`. Dla GLB identyfikator ma postać `model/city/city_car.glb`.

Przykład odczytu kolejki w Node dla osoby integrującej skrypt zrzutów:

```js
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const { stdout } = await run(
  process.execPath,
  ['tools/review/ledger.mjs', 'pending', '--json'],
  { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
);
const frames = JSON.parse(stdout)
  .filter((entry) => entry.type === 'map')
  .flatMap(({ map, points }) =>
    points
      .filter((p) => p.reproduce.view === 'clear')
      .flatMap(({ rule, path, reproduce }) =>
        reproduce.console.map((command) => ({
          map,
          rule,
          path,
          url: reproduce.url,
          command,
        })),
      ),
  );
```

Każdy element `frames` można podać do istniejącej sesji Playwright, otwierając `url` z `debug=1` i przekazując `command` do `window.__neoryder.command`. Pusta lista punktów dla konkretnej mapy pozwala użyć domyślnego spaceru z `--shots-only`.

## Wyjątek i zgłoszenie

Wyjątek należy zapisać w surowych danych mapy. Dopasowanie wymaga dokładnej ścieżki znaleziska i znanego identyfikatora reguły. Osobne flagi geometrii obejmują `edge: "open"` na płycie i `underpass: true` na rampie. Dla zamierzonego niewidzialnego kolidera podaj `visible: false` i niepusty `reason`.

```json
{
  "auditIgnore": [
    {
      "rule": "modelInModel",
      "path": "decor[71]",
      "reason": "Stół stoi wewnątrz otwartego wagonu. Obwiednia wagonu obejmuje przedział pasażerski."
    }
  ]
}
```

**Każdy błąd znaleziony na zrzutach przez agenta lub człowieka dostaje regułę albo test.** W zgłoszeniu wypełnij poniższe pola.

| Pole                             | Treść                                                             |
| -------------------------------- | ----------------------------------------------------------------- |
| Mapa, hash, plik ujęcia          | Identyfikacja wersji i dowód                                      |
| URL i komenda tp                 | Powtarzalne ustawienie kamery                                     |
| Błąd i oczekiwane zachowanie     | Co widzi gracz i co powinien zobaczyć                             |
| Reguła lub luka w obecnej regule | Wspólna cecha klasy błędów, właściwa ścieżka danych               |
| Dwie mapy testowe                | Minimalny przypadek wadliwy i poprawny, próg w jednostkach świata |
| Wynik po naprawie                | Test regresji, ponowny pomiar i ewentualne obniżenie bazy         |

## Modele

Audyt czyta transformacje węzłów aktywnej sceny GLB i geometrię prymitywów. Mierzy wymiary w metrach, bada odchylenie podstawy od Y = 0 (0,08 m), wysokość, liczbę trójkątów, materiały bazowe i emisję, brak odpowiedniego zestawu UV oraz puste liście poza szkieletem. Dla normalnych ostrzega powyżej 45% trójkątów skierowanych do środka obwiedni. Wklęsłe i otwarte siatki wymagają interpretacji. Kolory materiałów są analizowane bez próbkowania tekstur. Broń, efekty i wrogowie mają wyjątki według nazw. Limity kategorii dotyczą wysokości pojedynczego zasobu przed skalowaniem na mapie.

| Kategoria | Wysokość [m] | Trójkąty |
| --------- | -----------: | -------: |
| bw        |      0,05–18 |   40 000 |
| city      |      0,03–30 |   40 000 |
| fus       |      0,05–45 |   80 000 |
| lab       |      0,04–16 |   40 000 |
| dock      |      0,05–26 |   60 000 |
| power     |      0,06–45 |   80 000 |
| build     |      0,05–50 |   80 000 |
| enemy     |       0,08–8 |   60 000 |
| Broń      |     0,02–2,5 |   30 000 |
| Inne      |      0,02–50 |   80 000 |

## Metoda i ograniczenia

Pełny przebieg wykorzystuje `auditMap(map, {full: true, costs})`, surowe dane katalogu oraz koszty prymitywów z GLB. Dotychczasowa funkcja bez opcji `full` zachowuje sześć reguł używanych przez testy kontraktowe misji. Modele dekoracji mają obrócone obwiednie z pomiaru GLB. Dla modeli w blokach audyt odwzorowuje spód kolidera, obrót bloku i dodatkowy modelYaw. Trzy rozciągane modele przyjmują wymiary bloku. Pozostałe zachowują natywną skalę GLB. Własny kolider modelu nie jest jego podparciem. Aliasów `meshWithoutCollision` i `modelFloating` nie należy sumować z ich poprzednikami przy liczeniu usterek do naprawy.

Nawigacja używa grafu powierzchni gry, z parametrami areny albo siatką 0,5 m i wymiarami kapsuły. Graf uwzględnia jednokierunkowe zeskoki. Płyty obrócone poza osiami nawigacji są próbkowane do komórek. Ruchome platformy, zamykane grodzie, skok gracza i otwarcie przejścia w późniejszej fazie misji mogą zmienić osiągalność. Przesmyki są szacowane z rzutów obwiedni. Złożone ażurowe modele i częściowo odkryte schody wymagają obejrzenia.

Nazwane wyjątki modeli (`exceptions` w `src/world/mapAuditRules.ts`) obejmują też: puste obwiednie kopuły i cokołu biosfery, kładki biosfery, tunelu metra oraz obrysów dziur i wyłomów pustostanu (`hollow`); wyłomy w murze jako przejścia (`PASSAGE_FIXTURES`); drony patrolowe jako latające (`airborne`, bez `floatingObject`); wzajemne zachodzenie roślin, skał i brzegów stawu (`vegetation`, dla `overlap` i `modelInModel`); lico szyldu cofnięte za listwy bramy biosfery (`signMounts`, `decalFloating`). Pary `allowedPairs` działają teraz także w regule `overlap` (spiętrzony gruz, korony palm nad ławkami i latarniami).

Nowe reguły grupują próbki tej samej reguły i ścieżki danych w jedno wskazanie. Przy długiej krawędzi lub modelu przecinającym kilka przeszkód punkt pokazuje pierwsze wykryte miejsce. Rejestr liczy wykryte wskazania. Alias `meshWithoutCollision` rozwiązuje się do `noCollisionLargeProp` w filtrze CLI, wyjątkach danych i porównaniu historycznych limitów błędów.

Budżet GPU jest szacunkiem w 8 poziomych kierunkach co 4 m przy trasie. Uwzględnia odległość, kierunek, koszt prymitywów i przybliżone łączenie statyki. Odbicia, VFX, animacje, przesłonięcia i dodatkowe przebiegi renderera wpływają na wynik rzeczywisty. Próg 650 odpowiada testom M18/M19. Te testy mierzą renderer w Chromium. Kalibracja wykorzystuje sześć nieruchomych ujęć obu misji podanych poniżej. Próg miliona trójkątów pochodzi z dokumentacji runów. `tuning.arena.batchTriangleBudget` dotyczy pojedynczej grupy i służy do szacowania jej podziału. Budżet mapy 64 świateł pochodzi z dokumentacji runów, a limit lokalny z `tuning.city.maxLights`. Oszacowanie jasności pomija cienie, kierunek emisji oraz zmiany zasilania podczas misji.

### Kalibracja liczby wywołań rysowania

W Chromium, przy 1920 × 1080 i fx=lite, cztery kamery M18 zwróciły 316, 259, 159 i 279 wywołań. Test M18 przeliczył je własną poprawką Z1 na 306, 553, 413 i 605. Pięć kamer M19 zwróciło 101, 132, 101, 271 i 175. Wszystkie dziewięć pomiarów spełnia próg misji.

Dla czterech ustalonych pozycji M18 surowy estymator obiektów zwrócił 116, 98, 44 i 33. Dla dwóch stałych pozycji M19 (X = 55 i 93, Y = 80 i 130) zwrócił 44 i 43 wobec 101 i 175 w Chromium. Regresja liniowa na tych sześciu parach daje szacunek całej klatki równy zaokrągleniu w górę z 121,176 + 1,4866 × liczba wywołań dla geometrii. Pomiary z jadącej windy nie wchodzą do dopasowania. Kalibracja dotyczy tych dwóch misji i nie daje gwarancji dla innej mapy.

Opcjonalne `node tools/levels/mapAudit.mjs combatPillars --gpu --json pomiar.json` mierzy w Chromium spawn i wszystkie kadry wskazane przez reguły budżetu po zastosowaniu filtrów CLI. Osobne pole `gpu` zawiera liczbę wywołań i trójkątów z RenderInfoProbe oraz komendę odtworzenia. Skrypt nie zapisuje zrzutów.

## Wyniki AUDYT-Z1

Pełny przebieg po poprawkach objął 63 mapy w 34,47 s. Zwrócił 12 762 zgłoszeń, w tym 504 błędy i 12 258 ostrzeżeń. Najwięcej było wskazań `zFighting` (2801), `modelInWall` (1335) i `lampWithoutFixture` (1147). GLB dały 115 ostrzeżeń w 62 spośród 449 modeli: 55 pustych węzłów, 36 wskazań normalnych, 13 przesuniętych pivotów, 6 wysokości poza zakresem i 5 zarezerwowanych kolorów. Rejestr ma 512 pozycji `audit-ok` i 512 pozycji `pending`. Liczba przeglądów zrzutów wynosi zero.

| Sprawdzenie                                  | Wynik                                                                                                                                                                                                                  |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pełny audyt, baza per mapa i reguła, rejestr | 63/63 zgodne liczby; `ledger update --check` zgłasza 0 regresji                                                                                                                                                        |
| `pending --json`                             | 512 pozycji. Pierwszy punkt to alleyBackstreet, decor[51], `tp 32 16 0.0 -39.5 6.4`                                                                                                                                    |
| Filtrowanie CLI                              | `--rule narrowPassage` zwróciło 10 wskazań tej reguły na run1; po aktualizacji rejestru `--changed --json` zwraca pustą tablicę                                                                                        |
| Testy audytu map, reguł, modeli i rejestru   | 4 pliki, 143 testy zaliczone                                                                                                                                                                                           |
| Pełny zestaw jednostkowy                     | 379 plików, 4884 testy zaliczone, 2 opcjonalne pominięte, 2704,74 s z jednym workerem. Oba pominięte pomiary GPU przeszły osobno. Dodatkowy test geometrii modelu w bloku jest w ostatnim przebiegu 143 testów audytu. |
| TypeScript, ESLint i Prettier                | Zaliczone dla zakresu zlecenia                                                                                                                                                                                         |
| Pomiary renderera M18 i M19                  | Oba opcjonalne testy RenderInfoProbe zaliczone w Chromium                                                                                                                                                              |

W poniższych tabelach każda liczba obejmuje zgłoszenia przed przeglądem zrzutów. Areny obejmują scenę `arena` oraz pokoje o identyfikatorze rozpoczynającym się od `arena`. Osobne kolumny pokazują runy numerowane, pozostałe pokoje, misje i kryjówkę.

| Reguła                 | Co zgłasza                                                 | Próg                                                             | Poziom       | Runy | Misje | Kryjówka | Areny | Pokoje |
| ---------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------- | ------------ | ---: | ----: | -------: | ----: | -----: |
| `lowHeadroom`          | Za niski prześwit na trasie                                | 0,35–1,88 m                                                      | warn         |  284 |    88 |        4 |     3 |      2 |
| `narrowPassage`        | Szczelina między przeszkodami przy trasie                  | 0 < szerokość < 0,78 m                                           | warn         |  145 |    11 |        4 |     2 |     72 |
| `stairsUnderpass`      | Dojście do przestrzeni pod rampą                           | prześwit > 1,88 m                                                | warn         |   60 |    24 |        3 |    25 |     42 |
| `stairsNoLanding`      | Brak podparcia lub ściana na końcu rampy                   | wznios ≤ 0,35 m                                                  | warn         |    0 |     2 |        2 |     1 |      5 |
| `unreachable`          | Brak drogi do celu lub drogi powrotnej spawnu wroga        | graf kapsuły i kierunek zeskoku                                  | error        |    2 |    69 |        1 |     6 |      3 |
| `trapPocket`           | Dostępny zeskok bez powrotu                                | różnica poziomów > 0,35 m                                        | warn         |    4 |     6 |        2 |    17 |      9 |
| `fallOff`              | Otwarta krawędź dostępnej powierzchni                      | spadek ≥ 3 m lub pustka                                          | warn         |   97 |   181 |       11 |   601 |    110 |
| `modelInWall`          | GLB przenika bryłę stałą                                   | penetracja > 0,22 m                                              | warn         |  471 |   247 |       58 |   319 |    240 |
| `modelFloating`        | GLB lub oprawa bez podparcia                               | styk 0,18 m, zaczepy 0,32 m, elewacja 0,65 m                     | warn         |    0 |    42 |        1 |   271 |     68 |
| `modelSunk`            | Podstawa GLB pod powierzchnią                              | zagłębienie > 0,18 m                                             | warn         |   34 |    20 |        7 |   156 |     69 |
| `modelInModel`         | Wspólna objętość obwiedni GLB                              | penetracja > 0,22 m, wyjątki stół/biurko z krzesłem              | warn         |   63 |    88 |       46 |   456 |    165 |
| `collisionWithoutMesh` | Samotny niewidoczny kolider na podłodze                    | brak opisu i nakładania geometrii                                | warn         |    0 |     9 |        1 |     2 |      0 |
| `meshWithoutCollision` | Duży model na podłożu bez kolizji                          | wysokość > 0,6 m, podstawa > 0,5 m                               | error        |    0 |    58 |        0 |    89 |     59 |
| `blockingTheRoute`     | Model zwęża przejście przy trasie                          | szczelina < 0,78 m                                               | warn         |   64 |     5 |        2 |     2 |     72 |
| `lampWithoutFixture`   | Punkt świetlny oddalony od brył                            | > 0,6 m                                                          | warn         |   66 |   561 |       15 |   228 |    277 |
| `decalFloating`        | Środek naklejki poza powierzchnią                          | > 0,06 m od lica                                                 | warn         |    8 |     0 |        0 |     1 |      4 |
| `signFacingWall`       | Przesłonięte lico lub brak dostępnego widoku przed szyldem | przeszkoda do 0,6 m, próby widoku 1/2/4 m                        | warn         |  113 |    29 |       95 |    24 |     87 |
| `doorToWall`           | Brak podłogi lub blokada po stronie drzwi                  | próbka 0,78 m za obrysem                                         | warn         |   18 |     4 |        0 |    14 |     51 |
| `zFighting`            | Dwa nakładające się równoległe lica różnych materiałów     | różnica ≤ 0,002 m                                                | warn         | 1342 |   594 |      184 |   621 |     60 |
| `forbiddenColor`       | Barwa otoczenia w paśmie wroga/Orbis, gracza lub Rezonansu | HSV ±13°, S ≥ 0,55, V ≥ 0,5; role enemy/orbis, player, resonance | error        |    0 |     9 |        0 |     0 |      0 |
| `lightBudget`          | Za dużo źródeł w mapie lub przy punkcie                    | 64 na mapę, 8 w promieniu 12 m                                   | warn         |    4 |     6 |        0 |     3 |      0 |
| `darkCombatZone`       | Ciemna strefa spotkania lub spawnu                         | suma I/(1+d²) z uwzględnieniem zasięgu < 0,12                    | warn         |    0 |    34 |        0 |   129 |     20 |
| `drawBudget`           | Oszacowane wywołania rysowania w kadrze                    | > 650; zasięg 40 m, poziomy FOV 90°                              | warn         |  148 |   269 |        3 |    67 |     78 |
| `triangleBudget`       | Oszacowane trójkąty w kadrze                               | > 1 000 000; ta sama siatka i kierunki                           | warn         |    0 |     0 |        0 |     0 |      0 |
| `noCover`              | Brak pobliskiej bryły osłony                               | osłona ≥ 1 m w promieniu 6 m od trasy przy strefie               | warn         |    0 |    33 |        0 |   101 |      5 |
| `spawnTooClose`        | Spawn zbyt blisko wejścia lub trasy gracza                 | minSpawnDistance mapy, domyślnie 15 m                            | warn         |   75 |   499 |        0 |   133 |    173 |
| `spawnInView`          | Spawn w polu widzenia i bez przesłonięcia                  | poziomy FOV 90°, początek strefy                                 | warn         |    4 |   247 |        0 |     9 |     53 |
| `sniperNoLine`         | Brak linii ostrzału albo brak osłony gracza                | odcinek między stanowiskiem i wejściem, osłona jak noCover       | warn         |    0 |     5 |        0 |     0 |      0 |
| `objectiveNoMarker`    | Brak pozycji celu lub zasłonięcie na dojściu               | mapowanie objectiveOrder, odcinek z dojścia                      | error        |    0 |     1 |        0 |     0 |      0 |
| `noCollisionLargeProp` | Duża dekoracja bez proxy kolizji                           | wysokość > 0,6 m, podstawa > 0,5 m                               | error        |    0 |    58 |        0 |    89 |     59 |
| `floatingObject`       | Brak podparcia lub zakotwiczenia obiektu                   | 0,18 / 0,32 / 0,65 m według typu                                 | warn         |    0 |    49 |        1 |   270 |     82 |
| `outOfBounds`          | Poza spójną podłogą i zabudową                             | margines podłogi 0,35 m                                          | warn         |    0 |    17 |        1 |   195 |      6 |
| `overlap`              | Duplikat lub głębokie przenikanie obwiedni                 | 0,015 m dla duplikatów; penetracja 0,22 m                        | error / warn |    0 |    39 |        2 |    73 |    232 |
| `emptyRoom`            | Brak warstwy oprawy                                        | 0 świateł, dekoracji lub szyldów                                 | warn         |    0 |     0 |        0 |     3 |      0 |

### Znaleziska według mapy

W kolumnie reguł pominięto wartości zerowe.

#### Runy

| Mapa | Error | Warn | Liczby według reguły                                                                                                                                                                                                                                                                |
| ---- | ----: | ---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| run1 |     0 |  190 | `fallOff` 22, `trapPocket` 1, `spawnTooClose` 8, `spawnInView` 1, `doorToWall` 2, `lightBudget` 1, `modelInWall` 16, `modelInModel` 20, `modelSunk` 4, `lowHeadroom` 10, `narrowPassage` 10, `blockingTheRoute` 9, `zFighting` 65, `stairsUnderpass` 11, `drawBudget` 10            |
| run2 |     2 |  409 | `fallOff` 12, `unreachable` 2, `spawnTooClose` 4, `doorToWall` 2, `decalFloating` 1, `signFacingWall` 75, `modelSunk` 4, `modelInWall` 63, `modelInModel` 1, `lowHeadroom` 21, `zFighting` 185, `stairsUnderpass` 12, `drawBudget` 29                                               |
| run3 |     0 |  170 | `fallOff` 6, `spawnTooClose` 8, `doorToWall` 2, `lampWithoutFixture` 2, `signFacingWall` 2, `modelInWall` 49, `modelSunk` 10, `modelInModel` 4, `lowHeadroom` 21, `narrowPassage` 2, `blockingTheRoute` 2, `zFighting` 41, `stairsUnderpass` 6, `drawBudget` 15                     |
| run4 |     0 |  351 | `fallOff` 17, `trapPocket` 3, `spawnTooClose` 6, `doorToWall` 2, `lampWithoutFixture` 24, `decalFloating` 3, `signFacingWall` 4, `modelInWall` 156, `modelSunk` 13, `lowHeadroom` 17, `narrowPassage` 4, `blockingTheRoute` 2, `zFighting` 69, `stairsUnderpass` 7, `drawBudget` 24 |
| run5 |     0 |  335 | `fallOff` 4, `spawnTooClose` 10, `doorToWall` 2, `lightBudget` 1, `decalFloating` 1, `signFacingWall` 14, `modelInWall` 58, `modelSunk` 2, `lowHeadroom` 111, `narrowPassage` 25, `blockingTheRoute` 12, `zFighting` 91, `stairsUnderpass` 4                                        |
| run6 |     0 |  441 | `fallOff` 5, `spawnTooClose` 11, `spawnInView` 2, `doorToWall` 2, `lightBudget` 1, `signFacingWall` 8, `modelInWall` 16, `modelSunk` 1, `modelInModel` 9, `lowHeadroom` 56, `narrowPassage` 38, `blockingTheRoute` 13, `zFighting` 262, `stairsUnderpass` 3, `drawBudget` 14        |
| run7 |     0 |  426 | `fallOff` 12, `spawnTooClose` 7, `doorToWall` 2, `lampWithoutFixture` 29, `modelInWall` 11, `lowHeadroom` 15, `narrowPassage` 29, `blockingTheRoute` 10, `zFighting` 271, `stairsUnderpass` 8, `drawBudget` 32                                                                      |
| run8 |     0 |  329 | `fallOff` 9, `spawnTooClose` 9, `doorToWall` 2, `lampWithoutFixture` 11, `decalFloating` 3, `modelInWall` 95, `modelInModel` 29, `lowHeadroom` 9, `narrowPassage` 13, `blockingTheRoute` 13, `zFighting` 106, `stairsUnderpass` 6, `drawBudget` 24                                  |
| run9 |     0 |  349 | `fallOff` 10, `spawnTooClose` 12, `spawnInView` 1, `doorToWall` 2, `lightBudget` 1, `signFacingWall` 10, `modelInWall` 7, `lowHeadroom` 24, `narrowPassage` 24, `blockingTheRoute` 3, `zFighting` 252, `stairsUnderpass` 3                                                          |

#### Misje

| Mapa                   | Error | Warn | Liczby według reguły                                                                                                                                                                                                                                                                                                         |
| ---------------------- | ----: | ---: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| m01-maszty             |     2 |  148 | `floatingObject` 3, `overlap` 1, `noCollisionLargeProp` 1, `modelFloating` 3, `meshWithoutCollision` 1, `fallOff` 1, `spawnTooClose` 64, `spawnInView` 19, `noCover` 2, `lampWithoutFixture` 31, `signFacingWall` 1, `modelInWall` 7, `zFighting` 12, `stairsUnderpass` 4                                                    |
| m02-punkt-kontrolny    |     6 |  108 | `noCollisionLargeProp` 3, `meshWithoutCollision` 3, `spawnTooClose` 42, `spawnInView` 21, `doorToWall` 3, `lampWithoutFixture` 30, `signFacingWall` 1, `modelInWall` 1, `modelInModel` 2, `zFighting` 8                                                                                                                      |
| m03-list-przewozowy    |     0 |  195 | `outOfBounds` 6, `floatingObject` 4, `modelFloating` 4, `fallOff` 2, `spawnTooClose` 62, `spawnInView` 13, `darkCombatZone` 1, `lampWithoutFixture` 25, `signFacingWall` 2, `modelInWall` 42, `modelInModel` 6, `modelSunk` 1, `narrowPassage` 2, `blockingTheRoute` 2, `zFighting` 7, `stairsUnderpass` 4, `drawBudget` 12  |
| m04-ladunek-klasy-k    |    68 |  162 | `noCollisionLargeProp` 34, `overlap` 11, `meshWithoutCollision` 34, `fallOff` 1, `spawnTooClose` 24, `spawnInView` 24, `noCover` 2, `lampWithoutFixture` 37, `lightBudget` 2, `modelInWall` 16, `modelInModel` 3, `zFighting` 2, `drawBudget` 40                                                                             |
| m05-adiutant           |     0 |  122 | `floatingObject` 13, `outOfBounds` 4, `modelFloating` 7, `fallOff` 34, `spawnTooClose` 11, `spawnInView` 11, `noCover` 4, `lampWithoutFixture` 18, `zFighting` 13, `stairsUnderpass` 7                                                                                                                                       |
| m06-odlewnia           |     0 |  125 | `overlap` 2, `fallOff` 4, `spawnTooClose` 27, `spawnInView` 15, `lampWithoutFixture` 49, `modelInModel` 2, `modelInWall` 6, `lowHeadroom` 8, `zFighting` 8, `stairsUnderpass` 4                                                                                                                                              |
| m07-nocny-dyzur        |     8 |  302 | `noCollisionLargeProp` 4, `floatingObject` 9, `meshWithoutCollision` 4, `modelFloating` 8, `spawnTooClose` 55, `spawnInView` 12, `lampWithoutFixture` 95, `lightBudget` 2, `signFacingWall` 3, `modelInModel` 1, `modelInWall` 17, `lowHeadroom` 7, `narrowPassage` 2, `blockingTheRoute` 2, `zFighting` 43, `drawBudget` 46 |
| m08-kwarantanna        |     0 |  220 | `overlap` 4, `floatingObject` 2, `modelFloating` 2, `fallOff` 3, `spawnTooClose` 36, `spawnInView` 24, `lampWithoutFixture` 79, `lightBudget` 2, `modelInWall` 6, `zFighting` 4, `drawBudget` 58                                                                                                                             |
| m09-brat               |    26 |  114 | `floatingObject` 3, `noCollisionLargeProp` 13, `modelFloating` 3, `meshWithoutCollision` 13, `spawnTooClose` 30, `spawnInView` 17, `noCover` 3, `lampWithoutFixture` 37, `signFacingWall` 2, `modelInWall` 6, `modelInModel` 1, `zFighting` 12                                                                               |
| m10-archiwum           |     6 |  217 | `floatingObject` 15, `overlap` 13, `noCollisionLargeProp` 3, `modelFloating` 15, `meshWithoutCollision` 3, `fallOff` 8, `darkCombatZone` 5, `spawnTooClose` 15, `spawnInView` 10, `lampWithoutFixture` 29, `modelInWall` 22, `modelInModel` 2, `zFighting` 23, `stairsUnderpass` 2, `drawBudget` 58                          |
| m11-nadajnik           |    25 |  113 | `unreachable` 25, `spawnInView` 7, `noCover` 4, `darkCombatZone` 8, `spawnTooClose` 3, `lampWithoutFixture` 42, `signFacingWall` 15, `modelInWall` 5, `modelInModel` 3, `modelSunk` 4, `lowHeadroom` 1, `narrowPassage` 1, `blockingTheRoute` 1, `zFighting` 18, `drawBudget` 1                                              |
| m12-sluza              |     2 |  253 | `fallOff` 3, `unreachable` 2, `spawnTooClose` 9, `spawnInView` 8, `noCover` 3, `lampWithoutFixture` 41, `modelInWall` 6, `modelInModel` 6, `lowHeadroom` 16, `narrowPassage` 1, `zFighting` 144, `drawBudget` 16                                                                                                             |
| m13-kamerton           |     0 |  125 | `fallOff` 1, `spawnTooClose` 23, `spawnInView` 21, `lampWithoutFixture` 14, `signFacingWall` 2, `modelInWall` 18, `collisionWithoutMesh` 6, `zFighting` 29, `drawBudget` 11                                                                                                                                                  |
| m14-palacz             |     0 |  113 | `fallOff` 4, `darkCombatZone` 4, `spawnTooClose` 26, `spawnInView` 15, `sniperNoLine` 1, `signFacingWall` 2, `modelInWall` 5, `lowHeadroom` 10, `zFighting` 21, `drawBudget` 25                                                                                                                                              |
| m15-kamienna           |    17 |  283 | `overlap` 2, `fallOff` 11, `trapPocket` 6, `unreachable` 17, `spawnTooClose` 1, `sniperNoLine` 1, `doorToWall` 1, `lampWithoutFixture` 19, `modelInWall` 54, `modelSunk` 7, `modelInModel` 45, `lowHeadroom` 1, `collisionWithoutMesh` 3, `zFighting` 125, `stairsNoLanding` 2, `stairsUnderpass` 3, `drawBudget` 2          |
| m16-sala-monitorow     |     0 |  195 | `fallOff` 26, `spawnTooClose` 30, `spawnInView` 4, `darkCombatZone` 4, `lowHeadroom` 38, `narrowPassage` 1, `zFighting` 92                                                                                                                                                                                                   |
| m17-przerwa-w-dostawie |     3 |  114 | `forbiddenColor` 3, `fallOff` 12, `spawnTooClose` 21, `spawnInView` 13, `darkCombatZone` 3, `lampWithoutFixture` 9, `modelInWall` 13, `modelSunk` 7, `modelInModel` 9, `narrowPassage` 4, `zFighting` 23                                                                                                                     |
| m18-strojenie          |     1 |  130 | `overlap` 6, `fallOff` 70, `objectiveNoMarker` 1, `darkCombatZone` 9, `spawnTooClose` 13, `spawnInView` 7, `lampWithoutFixture` 6, `modelInModel` 6, `modelInWall` 2, `lowHeadroom` 4, `zFighting` 7                                                                                                                         |
| m19-pion               |    31 |   70 | `outOfBounds` 7, `forbiddenColor` 6, `fallOff` 1, `unreachable` 25, `spawnTooClose` 7, `spawnInView` 6, `noCover` 15, `sniperNoLine` 3, `signFacingWall` 1, `modelSunk` 1, `modelInWall` 21, `modelInModel` 2, `lowHeadroom` 3, `zFighting` 3                                                                                |

#### Kryjówka

| Mapa    | Error | Warn | Liczby według reguły                                                                                                                                                                                                                                                                                                                                                                |
| ------- | ----: | ---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| hideout |     1 |  442 | `outOfBounds` 1, `floatingObject` 1, `overlap` 2, `modelFloating` 1, `fallOff` 11, `trapPocket` 2, `unreachable` 1, `lampWithoutFixture` 15, `signFacingWall` 95, `modelInWall` 58, `modelSunk` 7, `modelInModel` 46, `lowHeadroom` 4, `collisionWithoutMesh` 1, `narrowPassage` 4, `blockingTheRoute` 2, `zFighting` 184, `stairsNoLanding` 2, `stairsUnderpass` 3, `drawBudget` 3 |

#### Areny

| Mapa                  | Error | Warn | Liczby według reguły                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------- | ----: | ---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| arena                 |     0 |    5 | `lampWithoutFixture` 1, `modelInModel` 4                                                                                                                                                                                                                                                                                                                                                                                                              |
| arenaConstructionSite |     3 |  618 | `overlap` 17, `noCollisionLargeProp` 1, `floatingObject` 33, `outOfBounds` 10, `meshWithoutCollision` 1, `modelFloating` 33, `fallOff` 254, `darkCombatZone` 40, `spawnInView` 7, `noCover` 17, `spawnTooClose` 9, `doorToWall` 2, `unreachable` 1, `lampWithoutFixture` 26, `decalFloating` 1, `signFacingWall` 23, `modelInModel` 113, `modelInWall` 24, `modelSunk` 2, `zFighting` 7                                                               |
| arenaContainerPort    |    79 |  609 | `noCollisionLargeProp` 39, `overlap` 7, `floatingObject` 41, `outOfBounds` 41, `emptyRoom` 1, `meshWithoutCollision` 39, `modelFloating` 41, `fallOff` 39, `trapPocket` 5, `spawnTooClose` 23, `darkCombatZone` 14, `noCover` 14, `doorToWall` 2, `unreachable` 1, `lampWithoutFixture` 18, `modelInModel` 138, `modelSunk` 10, `modelInWall` 34, `collisionWithoutMesh` 2, `zFighting` 171, `stairsNoLanding` 1, `stairsUnderpass` 6, `drawBudget` 1 |
| arenaFloodedDocks     |     9 |  229 | `noCollisionLargeProp` 4, `floatingObject` 12, `outOfBounds` 7, `meshWithoutCollision` 4, `modelFloating` 12, `trapPocket` 8, `fallOff` 12, `noCover` 7, `darkCombatZone` 14, `spawnTooClose` 11, `spawnInView` 2, `doorToWall` 2, `unreachable` 1, `lampWithoutFixture` 12, `modelInWall` 11, `modelSunk` 8, `modelInModel` 3, `zFighting` 106, `stairsUnderpass` 2                                                                                  |
| arenaOverpass         |    13 |  611 | `outOfBounds` 29, `overlap` 3, `noCollisionLargeProp` 6, `floatingObject` 35, `meshWithoutCollision` 6, `modelFloating` 37, `fallOff` 63, `noCover` 19, `spawnTooClose` 18, `darkCombatZone` 26, `doorToWall` 2, `unreachable` 1, `lampWithoutFixture` 40, `lightBudget` 1, `modelSunk` 70, `modelInWall` 92, `modelInModel` 50, `zFighting` 109, `stairsUnderpass` 16, `drawBudget` 1                                                                |
| arenaPowerPlant       |    33 |  317 | `outOfBounds` 20, `floatingObject` 16, `overlap` 8, `noCollisionLargeProp` 16, `emptyRoom` 1, `modelFloating` 16, `meshWithoutCollision` 16, `fallOff` 18, `noCover` 32, `spawnTooClose` 22, `darkCombatZone` 16, `doorToWall` 2, `unreachable` 1, `lampWithoutFixture` 63, `lightBudget` 1, `modelInModel` 27, `modelInWall` 32, `modelSunk` 8, `lowHeadroom` 3, `zFighting` 31, `stairsUnderpass` 1                                                 |
| arenaRailYard         |    29 |  819 | `overlap` 35, `noCollisionLargeProp` 14, `outOfBounds` 87, `floatingObject` 86, `emptyRoom` 1, `meshWithoutCollision` 14, `modelFloating` 86, `trapPocket` 4, `fallOff` 22, `noCover` 9, `spawnTooClose` 31, `doorToWall` 2, `unreachable` 1, `lampWithoutFixture` 20, `lightBudget` 1, `modelSunk` 54, `modelInWall` 100, `modelInModel` 89, `zFighting` 191, `drawBudget` 1                                                                         |
| arenaRooftops         |    18 |  518 | `floatingObject` 47, `noCollisionLargeProp` 9, `overlap` 3, `outOfBounds` 1, `modelFloating` 46, `meshWithoutCollision` 9, `fallOff` 193, `darkCombatZone` 19, `noCover` 3, `spawnTooClose` 19, `doorToWall` 2, `lampWithoutFixture` 48, `signFacingWall` 1, `modelSunk` 4, `modelInWall` 26, `modelInModel` 32, `narrowPassage` 2, `blockingTheRoute` 2, `zFighting` 6, `drawBudget` 64                                                              |

#### Pokoje

| Mapa                  | Error | Warn | Liczby według reguły                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | ----: | ---: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| alleyBackstreet       |     6 |   42 | `noCollisionLargeProp` 3, `overlap` 1, `meshWithoutCollision` 3, `fallOff` 8, `spawnTooClose` 11, `darkCombatZone` 1, `spawnInView` 3, `doorToWall` 2, `lampWithoutFixture` 8, `modelInWall` 1, `modelInModel` 1, `stairsUnderpass` 3, `stairsNoLanding` 1, `drawBudget` 2                                                                                                 |
| alleyCrossing         |     0 |   69 | `floatingObject` 4, `overlap` 1, `modelFloating` 2, `fallOff` 10, `spawnTooClose` 9, `spawnInView` 1, `darkCombatZone` 1, `doorToWall` 2, `lampWithoutFixture` 7, `decalFloating` 1, `modelInWall` 4, `narrowPassage` 2, `blockingTheRoute` 2, `zFighting` 10, `stairsUnderpass` 3, `drawBudget` 10                                                                        |
| alleyMarket           |     0 |   89 | `floatingObject` 14, `overlap` 4, `modelFloating` 14, `fallOff` 5, `spawnTooClose` 7, `darkCombatZone` 2, `spawnInView` 2, `doorToWall` 2, `lampWithoutFixture` 16, `signFacingWall` 1, `modelInWall` 11, `narrowPassage` 2, `blockingTheRoute` 2, `zFighting` 2, `stairsUnderpass` 2, `drawBudget` 3                                                                      |
| alleyUnderpass        |     1 |   98 | `overlap` 3, `floatingObject` 1, `modelFloating` 1, `fallOff` 6, `trapPocket` 3, `spawnTooClose` 9, `noCover` 2, `doorToWall` 2, `lampWithoutFixture` 22, `modelSunk` 10, `modelInWall` 9, `modelInModel` 6, `narrowPassage` 1, `blockingTheRoute` 1, `zFighting` 13, `stairsNoLanding` 2, `stairsUnderpass` 1, `drawBudget` 7                                             |
| alleyUnderpassMission |     0 |   20 | `floatingObject` 2, `modelFloating` 2, `fallOff` 1, `spawnInView` 1, `doorToWall` 2, `lampWithoutFixture` 7, `modelInModel` 4, `drawBudget` 1                                                                                                                                                                                                                              |
| bossRoom              |     0 |   10 | `fallOff` 1, `doorToWall` 1, `lampWithoutFixture` 5, `modelInModel` 2, `drawBudget` 1                                                                                                                                                                                                                                                                                      |
| combatCorridor        |    30 |  127 | `noCollisionLargeProp` 15, `overlap` 10, `meshWithoutCollision` 15, `fallOff` 5, `trapPocket` 2, `spawnTooClose` 8, `spawnInView` 4, `darkCombatZone` 6, `doorToWall` 2, `lampWithoutFixture` 20, `signFacingWall` 2, `modelInWall` 15, `modelInModel` 32, `modelSunk` 2, `narrowPassage` 4, `blockingTheRoute` 4, `zFighting` 4, `stairsUnderpass` 2, `drawBudget` 5      |
| combatFloodedTunnel   |    24 |   89 | `noCollisionLargeProp` 12, `overlap` 10, `meshWithoutCollision` 12, `fallOff` 10, `spawnTooClose` 11, `spawnInView` 3, `darkCombatZone` 2, `doorToWall` 2, `lampWithoutFixture` 7, `signFacingWall` 3, `modelInWall` 11, `modelInModel` 8, `modelSunk` 1, `narrowPassage` 2, `blockingTheRoute` 2, `zFighting` 9, `stairsNoLanding` 1, `stairsUnderpass` 4, `drawBudget` 3 |
| combatLaserYard       |     8 |   72 | `overlap` 10, `noCollisionLargeProp` 4, `meshWithoutCollision` 4, `fallOff` 6, `spawnTooClose` 9, `spawnInView` 2, `darkCombatZone` 1, `doorToWall` 2, `lampWithoutFixture` 18, `signFacingWall` 3, `modelInWall` 7, `modelInModel` 5, `narrowPassage` 2, `blockingTheRoute` 2, `stairsUnderpass` 2, `drawBudget` 3                                                        |
| combatPillars         |     0 |   61 | `overlap` 4, `floatingObject` 5, `fallOff` 4, `spawnTooClose` 8, `spawnInView` 4, `doorToWall` 2, `lampWithoutFixture` 6, `signFacingWall` 3, `modelInWall` 4, `narrowPassage` 7, `blockingTheRoute` 7, `zFighting` 1, `stairsUnderpass` 2, `drawBudget` 4                                                                                                                 |
| combatPlatforms       |    26 |   54 | `noCollisionLargeProp` 13, `meshWithoutCollision` 13, `fallOff` 5, `noCover` 2, `spawnTooClose` 10, `spawnInView` 7, `darkCombatZone` 1, `doorToWall` 2, `lampWithoutFixture` 5, `signFacingWall` 4, `modelSunk` 2, `modelInModel` 1, `modelInWall` 1, `narrowPassage` 2, `blockingTheRoute` 2, `zFighting` 1, `stairsUnderpass` 4, `drawBudget` 5                         |
| combatRing            |     0 |   24 | `floatingObject` 2, `modelFloating` 2, `fallOff` 1, `darkCombatZone` 1, `spawnTooClose` 6, `spawnInView` 1, `doorToWall` 2, `lampWithoutFixture` 6, `narrowPassage` 1, `blockingTheRoute` 1, `drawBudget` 1                                                                                                                                                                |
| combatSubstation      |     7 |   90 | `floatingObject` 12, `outOfBounds` 2, `overlap` 11, `noCollisionLargeProp` 3, `modelFloating` 12, `meshWithoutCollision` 3, `fallOff` 5, `unreachable` 1, `spawnTooClose` 7, `spawnInView` 1, `darkCombatZone` 1, `doorToWall` 2, `lampWithoutFixture` 18, `modelInWall` 3, `modelSunk` 6, `modelInModel` 1, `stairsUnderpass` 2, `drawBudget` 7                           |
| combatWarehouse       |     0 |  109 | `overlap` 5, `floatingObject` 5, `fallOff` 3, `spawnTooClose` 10, `spawnInView` 2, `darkCombatZone` 1, `doorToWall` 2, `lampWithoutFixture` 24, `signFacingWall` 2, `modelInModel` 42, `modelInWall` 2, `modelSunk` 3, `narrowPassage` 1, `blockingTheRoute` 1, `stairsUnderpass` 1, `drawBudget` 5                                                                        |
| combatYard            |     0 |   57 | `overlap` 6, `fallOff` 7, `spawnTooClose` 8, `spawnInView` 1, `doorToWall` 2, `lampWithoutFixture` 8, `modelSunk` 1, `modelInWall` 2, `modelInModel` 16, `stairsUnderpass` 3, `drawBudget` 3                                                                                                                                                                               |
| eliteChemPlant        |     0 |  128 | `overlap` 23, `fallOff` 6, `spawnTooClose` 12, `darkCombatZone` 2, `spawnInView` 1, `doorToWall` 2, `lampWithoutFixture` 17, `signFacingWall` 7, `modelInWall` 32, `modelInModel` 2, `narrowPassage` 7, `blockingTheRoute` 7, `zFighting` 2, `stairsUnderpass` 3, `drawBudget` 5                                                                                           |
| eliteCourtyard        |     0 |  106 | `floatingObject` 7, `overlap` 20, `modelFloating` 7, `fallOff` 6, `spawnTooClose` 9, `spawnInView` 2, `doorToWall` 2, `lampWithoutFixture` 11, `signFacingWall` 7, `modelInWall` 13, `modelSunk` 3, `modelInModel` 1, `narrowPassage` 6, `blockingTheRoute` 6, `zFighting` 1, `stairsUnderpass` 2, `drawBudget` 3                                                          |
| eliteFoundry          |     0 |  164 | `overlap` 37, `fallOff` 6, `spawnTooClose` 14, `spawnInView` 4, `doorToWall` 2, `lampWithoutFixture` 21, `signFacingWall` 17, `modelInWall` 41, `modelInModel` 1, `lowHeadroom` 2, `narrowPassage` 6, `blockingTheRoute` 6, `zFighting` 1, `stairsUnderpass` 3, `drawBudget` 3                                                                                             |
| eliteHall             |    14 |  200 | `overlap` 29, `noCollisionLargeProp` 7, `meshWithoutCollision` 7, `fallOff` 5, `spawnTooClose` 12, `spawnInView` 7, `noCover` 1, `doorToWall` 2, `lampWithoutFixture` 17, `signFacingWall` 8, `modelSunk` 23, `modelInModel` 35, `modelInWall` 24, `narrowPassage` 15, `blockingTheRoute` 15, `stairsNoLanding` 1, `stairsUnderpass` 1, `drawBudget` 5                     |
| noodleShop            |     0 |   12 | `floatingObject` 1, `modelFloating` 1, `fallOff` 1, `doorToWall` 2, `lampWithoutFixture` 3, `modelInModel` 2, `modelInWall` 2                                                                                                                                                                                                                                              |
| plazaHolo             |     0 |  274 | `overlap` 58, `floatingObject` 26, `modelFloating` 24, `fallOff` 4, `trapPocket` 4, `spawnTooClose` 13, `spawnInView` 7, `darkCombatZone` 1, `doorToWall` 2, `lampWithoutFixture` 9, `signFacingWall` 19, `modelInWall` 52, `modelSunk` 18, `narrowPassage` 14, `blockingTheRoute` 14, `zFighting` 3, `stairsUnderpass` 4, `drawBudget` 2                                  |
| puzzleLaser           |     1 |   14 | `fallOff` 1, `unreachable` 1, `doorToWall` 2, `lampWithoutFixture` 4, `modelInModel` 2, `zFighting` 5                                                                                                                                                                                                                                                                      |
| puzzlePlate           |     1 |   13 | `fallOff` 1, `unreachable` 1, `doorToWall` 2, `lampWithoutFixture` 4, `modelInWall` 2, `modelInModel` 2, `zFighting` 2                                                                                                                                                                                                                                                     |
| restRoom              |     0 |   18 | `fallOff` 1, `doorToWall` 2, `lampWithoutFixture` 3, `signFacingWall` 3, `modelInWall` 4, `modelInModel` 1, `zFighting` 4                                                                                                                                                                                                                                                  |
| rooftopRest           |     4 |   28 | `noCollisionLargeProp` 2, `floatingObject` 2, `outOfBounds` 4, `meshWithoutCollision` 2, `modelFloating` 2, `fallOff` 1, `doorToWall` 2, `lampWithoutFixture` 8, `decalFloating` 3, `signFacingWall` 6                                                                                                                                                                     |
| shopRoom              |     0 |   13 | `floatingObject` 1, `modelFloating` 1, `fallOff` 1, `doorToWall` 2, `lampWithoutFixture` 3, `signFacingWall` 2, `modelInModel` 1, `zFighting` 2                                                                                                                                                                                                                            |

### Przykładowe odtworzenia klas A i B

Po trzy punkty dla każdej reguły przechodniości i fizyki. Współrzędne dotyczą znaleziska. Komenda ustawia kamerę na podłodze.

| Reguła                 | Mapa i ścieżka                       | Pozycja XYZ [m]      | Scena                                       | Konsola                                                     |
| ---------------------- | ------------------------------------ | -------------------- | ------------------------------------------- | ----------------------------------------------------------- |
| `lowHeadroom`          | run1 · `blocks[38]`                  | -9.46, 0, 25.5       | `?scene=map-walk&map=run1`                  | `tp -9.46 27.5 0.0 -39.5 0`                                 |
| `lowHeadroom`          | m06-odlewnia · `blocks[90]`          | 73.13, 0, 6.88       | `?scene=map-walk&map=m06-odlewnia`          | `tp 75.13 6.88 90.0 -39.5 0`                                |
| `lowHeadroom`          | hideout · `blocks[543]`              | -9, 0, -3.56         | `?scene=map-walk&map=hideout`               | `tp -7 -3.56 90.0 -39.5 0`                                  |
| `narrowPassage`        | run1 · `blocks[60]`                  | -9.745, 0.025, 27.35 | `?scene=map-walk&map=run1`                  | `tp -9.745000000000001 29.35 0.0 -39.1 0`                   |
| `narrowPassage`        | m03-list-przewozowy · `blocks[53]`   | 47.1, 0, -1.1        | `?scene=map-walk&map=m03-list-przewozowy`   | `tp 47.099999999999994 0.8999999999999999 0.0 -39.5 0`      |
| `narrowPassage`        | hideout · `blocks[1475]`             | -0.1, 0, 11.8        | `?scene=map-walk&map=hideout`               | `tp 1.9000000000000001 11.8 90.0 -39.5 0`                   |
| `stairsUnderpass`      | run1 · `blocks[33]`                  | -8, 2.582, 22.521    | `?scene=map-walk&map=run1`                  | `tp -8 24.521420903953548 0.0 -21.5 1.718083072976059`      |
| `stairsUnderpass`      | m01-maszty · `blocks[95]`            | 194.079, 4.317, -5.5 | `?scene=map-walk&map=m01-maszty`            | `tp 194.0790593680382 -3.5 0.0 53.1 0`                      |
| `stairsUnderpass`      | hideout · `blocks[580]`              | -28.02, 5.489, -11.5 | `?scene=map-walk&map=hideout`               | `tp -28.020385780244254 -9.5 0.0 62.5 0`                    |
| `stairsNoLanding`      | m15-kamienna · `blocks[49]`          | 38.2, -0.014, -5.977 | `?scene=map-walk&map=m15-kamienna`          | `tp 38.2 -3.9774390018408496 0.0 -11.8 -1.2454852852076874` |
| `stairsNoLanding`      | hideout · `blocks[49]`               | 38.2, -0.014, -5.977 | `?scene=map-walk&map=hideout`               | `tp 38.2 -3.9774390018408496 0.0 -11.8 -1.2454852852076874` |
| `stairsNoLanding`      | arenaContainerPort · `blocks[146]`   | -77.977, 15.373, 95  | `?scene=map-walk&map=arenaContainerPort`    | `tp -77.97668186014593 97 0.0 24.8 12.8`                    |
| `unreachable`          | run2 · `arena.points[1]`             | 0, 0, 0              | `?scene=map-walk&map=run2`                  | `tp 0 22 0.0 -4.3 0`                                        |
| `unreachable`          | m11-nadajnik · `checkpoints[1]`      | 94, 0, 0             | `?scene=map-walk&map=m11-nadajnik`          | `tp 94 2 0.0 -39.5 0`                                       |
| `unreachable`          | hideout · `stations[0]`              | -9, 0, -4.6          | `?scene=map-walk&map=hideout`               | `tp -7 -4.6 90.0 -39.5 0`                                   |
| `trapPocket`           | run1 · `blocks[83]`                  | 3.113, 0, 26.18      | `?scene=map-walk&map=run1`                  | `tp 3.1133274385439713 28.18 0.0 -39.5 0`                   |
| `trapPocket`           | m15-kamienna · `blocks[566]`         | -28.68, 5.071, 10.75 | `?scene=map-walk&map=m15-kamienna`          | `tp -28.68 12.75 0.0 59.7 0`                                |
| `trapPocket`           | hideout · `blocks[552]`              | -28.68, 0, -12.75    | `?scene=map-walk&map=hideout`               | `tp -28.68 -10.75 0.0 -39.5 0`                              |
| `fallOff`              | run1 · `blocks[1]`                   | -16.75, 0, 30.32     | `?scene=map-walk&map=run1`                  | `tp -14.75 30.32 90.0 -39.5 0`                              |
| `fallOff`              | m01-maszty · `blocks[95]`            | 193.579, 3.892, -4.5 | `?scene=map-walk&map=m01-maszty`            | `tp 193.5790593680382 -2.5 0.0 48.3 0`                      |
| `fallOff`              | hideout · `blocks[0]`                | -37.75, 0, -7.68     | `?scene=map-walk&map=hideout`               | `tp -35.75 -7.68 90.0 -39.5 0`                              |
| `modelInWall`          | run1 · `decor[12]`                   | 3.13, 6.75, 24.8     | `?scene=map-walk&map=run1`                  | `tp 3.13 26.8 0.0 68.6 0`                                   |
| `modelInWall`          | m01-maszty · `decor[1]`              | 21, 0, -5.6          | `?scene=map-walk&map=m01-maszty`            | `tp 21 -3.5999999999999996 0.0 -39.5 0`                     |
| `modelInWall`          | hideout · `decor[4]`                 | 14.2, 0.436, 14.75   | `?scene=map-walk&map=hideout`               | `tp 14.2 16.75 0.0 -31.3 0`                                 |
| `modelFloating`        | m01-maszty · `decor[0]`              | 3, 5.44, -0.19       | `?scene=map-walk&map=m01-maszty`            | `tp 3 1.81 0.0 62.2 0`                                      |
| `modelFloating`        | hideout · `decor[0]`                 | 12.5, 0.8, 24.5      | `?scene=map-walk&map=hideout`               | `tp 14.5 24.5 90.0 -23.0 0`                                 |
| `modelFloating`        | arenaConstructionSite · `decor[348]` | 10, 7.26, 9.78       | `?scene=map-walk&map=arenaConstructionSite` | `tp 10 11.78 0.0 70.4 0`                                    |
| `modelSunk`            | run1 · `blocks[189]`                 | -8, 6.25, -7.705     | `?scene=map-walk&map=run1`                  | `tp -8 -5.705 0.0 38.7 3`                                   |
| `modelSunk`            | m03-list-przewozowy · `decor[110]`   | 244, -2.6, -15.8     | `?scene=map-walk&map=m03-list-przewozowy`   | `tp 5 0 -86.2 -1.0 0`                                       |
| `modelSunk`            | hideout · `decor[71]`                | -9, -1.3, -4.5       | `?scene=map-walk&map=hideout`               | `tp -3.2 12.2 19.2 -9.5 0`                                  |
| `modelInModel`         | run1 · `decor[16]`                   | 0, 4.83, 25          | `?scene=map-walk&map=run1`                  | `tp 0 27 0.0 57.8 0`                                        |
| `modelInModel`         | m02-punkt-kontrolny · `blocks[132]`  | 61, 1.296, -10       | `?scene=map-walk&map=m02-punkt-kontrolny`   | `tp 61 -8 0.0 -10.1 0`                                      |
| `modelInModel`         | hideout · `decor[71]`                | -9, -1.3, -4.5       | `?scene=map-walk&map=hideout`               | `tp -3.2 12.2 19.2 -9.5 0`                                  |
| `collisionWithoutMesh` | m13-kamerton · `blocks[744]`         | 58.32, 0, 0          | `?scene=map-walk&map=m13-kamerton`          | `tp 58.32 2 0.0 -39.5 0`                                    |
| `collisionWithoutMesh` | hideout · `blocks[583]`              | 27.975, 5.5, 11.75   | `?scene=map-walk&map=hideout`               | `tp 27.975 13.75 0.0 62.5 0`                                |
| `collisionWithoutMesh` | arenaContainerPort · `blocks[2077]`  | 126, 0, 63.5         | `?scene=map-walk&map=arenaContainerPort`    | `tp 126 65.5 0.0 -39.5 0`                                   |
| `meshWithoutCollision` | m01-maszty · `decor[17]`             | 209, 4.25, -6.3      | `?scene=map-walk&map=m01-maszty`            | `tp 209 -4.3 0.0 -39.5 4.25`                                |
| `meshWithoutCollision` | arenaConstructionSite · `decor[159]` | 99.5, 0, 112.6       | `?scene=map-walk&map=arenaConstructionSite` | `tp 101.5 112.6 90.0 -39.5 0`                               |
| `meshWithoutCollision` | alleyBackstreet · `decor[51]`        | 32, 6.4, 14          | `?scene=map-walk&map=alleyBackstreet`       | `tp 32 16 0.0 -39.5 6.4`                                    |
| `blockingTheRoute`     | run1 · `blocks[60]`                  | -9.745, 0.025, 27.35 | `?scene=map-walk&map=run1`                  | `tp -9.745000000000001 29.35 0.0 -39.1 0`                   |
| `blockingTheRoute`     | m03-list-przewozowy · `blocks[53]`   | 47.1, 0, -1.1        | `?scene=map-walk&map=m03-list-przewozowy`   | `tp 47.099999999999994 0.8999999999999999 0.0 -39.5 0`      |
| `blockingTheRoute`     | hideout · `decor[55]`                | -1.85, 0, 12.999     | `?scene=map-walk&map=hideout`               | `tp -1.8499988705258603 14.998759917649629 0.0 -39.5 0`     |

### Kontrola próbki 20 zgłoszeń

Próba celowa z danych, generatorów i pomiarów Chromium. Poniższa ocena dotyczy przydatności zgłoszenia do poprawy mapy. Nie jest estymacją statystyczną całego katalogu.

| Mapa i ścieżki                                | Liczba | Ocena                                                                                                                                                         |
| --------------------------------------------- | -----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M17 displayPanels[158–160]                    |      3 | Czerwień potwierdzona. Migające lampy masztu są jawnie wymagane testem M17. Trzy alarmy o obiektach celowych.                                                 |
| M19 displayPanels[191–193]                    |      3 | Czerwień potwierdzona. Generator stawia lampy sygnalizacyjne na wysokości 202 m, zgodnie z testem M19. Trzy alarmy o obiektach celowych.                      |
| combatPillars, pierwsze trzy kadry drawBudget |      3 | Pomiar GPU 191, 207 i 146 wywołań przy szacunkach 681, 664 i 716. Trzy fałszywe przekroczenia budżetu 650.                                                    |
| alleyBackstreet decor[51–52]                  |      2 | Agregat dachowy i antena stoją na grywalnej płycie bloku 24. Dane potwierdzają brak własnego kolidera.                                                        |
| alleyMarket lights[1–2]                       |      2 | Dwa punkty na wysokości 7 m. Najbliższe latarnie i łańcuchy leżą poza tolerancją. Brak oprawy w danych potwierdzony.                                          |
| run1 decor[12]                                |      1 | Kabel ma obwiednię obejmującą belkę 119. Bez obejrzenia kształtu kabla nie da się rozstrzygnąć kolizji.                                                       |
| hideout decor[71]                             |      1 | Stolik mieści się w otwartym przedziale wagonu. Alarm wynika prawdopodobnie z traktowania obwiedni wagonu jako pełnej bryły.                                  |
| hideout decor[76]                             |      1 | Łańcuch lampionów i wagon. Samo nakładanie obwiedni nie rozstrzyga, czy lampiony przechodzą przez ścianę.                                                     |
| M12 objectivePositions.grodz-1 i grodz-2      |      2 | Punkty interakcji są odpowiednio 2,4 i 3,6 m nad poziomem bazowym. Graf nie potwierdza dojścia pod sam środek celu. Potrzebna weryfikacja zasięgu interakcji. |
| arenaContainerPort i arenaRailYard, signs     |      2 | Brak wpisów warstwy szyldów w obu danych mapy potwierdzony.                                                                                                   |

W tej celowej próbce **10/20 (50%)** zgłoszeń uznałem za prawdopodobnie zbędne przy poprawianiu mapy. Sześć dotyczy zamierzonych lamp naruszających ogólną regułę palety, trzy to przekroczenia budżetu wykluczone pomiarem GPU, jedno to prawdopodobne nakładanie obwiedni pustego wnętrza wagonu. **6/20** ma potwierdzoną cechę w danych, **4/20** wymaga sprawdzenia w grze. Licząc wyłącznie fałszywe detekcje wraz z prawdopodobnym alarmem wagonu, szacunek wynosi **4/20 (20%)**. Trzy z nich potwierdza pomiar renderera.

Łącznie zmierzono w Chromium cztery wskazania `drawBudget` na `combatPillars`. Szacunki wyniosły 681, 664, 716 i 713 wywołań. W tych samych pozycjach i kierunkach `RenderInfoProbe` odczytał 191, 207, 146 i 228. Wszystkie cztery ostrzeżenia w pomiarze kontrolnym były fałszywe. Kadr startowy miał 226 wywołań i 103 522 trójkąty. Duże rozbieżności przy przeniesieniu kalibracji z misji na zwykły pokój przemawiają za weryfikacją wskazań flagą `--gpu` przed przebudową danych.

### Pliki zlecenia

| Zakres                                | Pliki                                                                                                                          |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Reguły, geometria i szacunek klatki   | `src/world/mapAudit.ts`, `mapAuditGeometry.ts`, `mapAuditLayout.ts`, `mapAuditPerformance.ts`, `mapAuditRules.ts`              |
| Uruchomienie, hashe, modele i GPU     | `tools/levels/mapAudit.mjs`, `tools/review/changed.mjs`, `inventory.mjs`, `ledger.mjs`, `modelAudit.mjs`, `mapGpu.mjs`         |
| Testy i baza                          | `tests/unit/mapAudit.test.ts`, `mapAuditRules.test.ts`, `modelAudit.test.ts`, `reviewLedger.test.ts`, `mapAudit.baseline.json` |
| Dane misji i generatory               | `tools/levels/buildM07.mjs`, `buildM14.mjs`, `buildM18.mjs` i odpowiadające im mapy w `src/data/levels/`                       |
| Rejestr, dokumentacja i automatyzacja | `docs/audits/review-ledger.json`, `docs/audits/README.md`, `package.json`, `.github/workflows/ci.yml`                          |

### Korekty misji

- M07, `decals[5]`. Plakat znajdował się 0,10 m przed betonem o licu X = 0. Generator ustawia X = 0,018 m. Z wyniku generatora przeniesiono tylko ten wpis, ponieważ pełna regeneracja zastąpiłaby późniejsze spotkania skradankowe.
- M14, `decals[23,31,83,91,148,161,188,199]`. Generator ogranicza pozycję środka zacieku do końca ściany pomniejszonego o połowę jego szerokości. Diff JSON zawiera osiem współrzędnych X.

- M18, `displayPanels[13–15].color`. Scenariusz M18 w warstwie 5 wprost wymaga czerwonych kabli do wrogich wzmacniaczy Chóru. Generator zapisuje trzy dokładne wyjątki z uzasadnieniem. Porównanie wyników generowania potwierdziło, że jedyną zmianą mapy jest pole `auditIgnore`. Kolor i czytelność celu misji pozostają zgodne ze scenariuszem.
