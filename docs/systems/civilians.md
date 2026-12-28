# Cywile — naukowcy Kurogane Arms i pracownicy stacji TV

Neutralne postacie w pokojach walki: nie atakują, nie są przeciwnikami ani
sojusznikami. Nie uczestniczą w dyrektorze walki, aim assist, celowaniu wrogów,
liczeniu zabójstw wrogów ani warunku ukończenia pokoju. Brak nagród i kar.

## Dane i symulacja

W run12 identyfikator definicji w spawnie określa zawód i strój. Prezenter ma marynarkę i krawat, operator bluzę i ładownice, realizator zestaw słuchawkowy z mikrofonem, technik kamizelkę i pas narzędziowy, a asystentka fartuch roboczy na koszuli i identyfikator produkcji. Każdy ma osobny plik `src/data/civilians/tv*.json` z częściami garderoby i paletą. Pole `materialColors` wariantu pozwala nadać tkaninom, włosom i skórze osobne odcienie. Dodatki ekipy powstają na szkielecie cywila w `tools/arenas/run/_run12Crew.mjs`. Wszystkie pięć ról korzysta z parametrów percepcji, ruchu i zdrowia naukowca, tej samej maszyny stanów i tej samej fizyki trafień.

`src/data/civilians/scientist.json`, walidacja zod w `civilianSchema.ts`:
`id`, `model`, `clothingVariants` (`parts`, `coatColor`, `pantsColor`, `accent`, `face`),
`maxHealth`, `fleeSpeedMps`, `visionRangeM`, `visionAngleDeg` (pełny kąt),
`reactionS`. Początkowo 40 HP, bieg 5 m/s, wzrok 18 m / 160°, reakcja 0,3 s.
Pozostałe liczby są w `tuning.civilians`, dostępne w lil-gui.

### Wygląd

`face` (`m01`–`m14`) to głowa z `npc_mapy.glb`: zastępuje głowę manekina oraz części `tv_face`, `tv_crop`,
`tv_bun` i `head_hood`, a dłonie przejmują kolor jej skóry. `NpcFigure` (`src/render/npcFigure.ts`) dopasowuje
sylwetkę, doszywa mankiety, szwy, kieszenie i pas w odcieniach koloru wierzchu (nie pod kamizelką ani fartuchem)
i łączy postać w dwie siatki na jednym szkielecie: bliską i uproszczoną daleką (próg `tuning.hub.npcDetailM`).
Z bliska postać mruga i porusza ustami w rozmowie; śpiący i martwi mają zamknięte oczy. Więźniowie z run14
używają tych samych głów (numer celi wybiera twarz). Światło jest wspólne z kryjówką (`src/render/npcLight.ts`):
`tuning.hub.npcLightFloor` doświetla w mroku, `npcLightTint` ogranicza kolor lamp na skórze i ubraniu,
`npcEdge` to chłodny brzeg sylwetki (tylko mapy).

Pokój przyjmuje opcjonalne `civilians: [{ id, position, yaw? }]` i `hideSpots`.
Pozycja oznacza stopy, yaw jest w radianach, przód modelu to +Z. Powtórzenie
id definicji tworzy odrębne encje. Pokoje bez `civilians` działają jak wcześniej.

### Reakcje

Każda osoba losuje z `Rng.fork` usposobienie według wag `reactions` definicji
(domyślnie ucieczka 4, ręce w górze 3, padnięcie 3). Stany:

| Stan | Zachowanie | Wyjście |
|---|---|---|
| `idle` | Klip `idleClip`; patrzy i słucha | Widoczny gracz przez `reactionS` albo hałas |
| `startled` | Odwraca się do źródła hałasu; zwłoka `startleS` × cecha osobista | Reakcja według usposobienia |
| `surrendering` | Stoi z rękami w górze, obraca się za graczem bliżej niż `surrenderRangeM` | Strzał tuż obok: `prone`; gracz zniknął na `surrenderCalmS`: ucieczka |
| `prone` | Leży z dłońmi na głowie, głową od zagrożenia | `proneCalmS` ciszy i brak gracza w `proneThreatM`: ucieczka |
| `fleeing` | Bieg do zarezerwowanej kryjówki | Na miejscu, bez kryjówki lub drogi: `crouching` |
| `crouching` | Kuca, osłaniając głowę, do końca pokoju | — |
| `dead` | Ragdoll | — |

Słuch: strzały gracza i wrogów (`weapon_fired`, `projectile_spawned`) do `hearShotM`,
wybuchy do `hearExplosionM`; za ścianą zasięg maleje o `hearMuffle`. Strzał bliżej niż
`closeShotM` przy wolnej linii, własna rana i widok trafienia innej osoby (`witnessM`)
liczą się jako zagrożenie tuż obok. Hałasy jednego strzelca z tego samego kroku to jedno
zdarzenie. Ciało kładzie się tylko tam, gdzie mieści się na równej podłodze (bez ścian,
schodów, krawędzi i innych leżących); inaczej osoba kuca. Utrata widoczności gracza przed
reakcją zeruje licznik wzroku.

Więźniowie w celach (run14) są dekoracją, ale na hałas też reagują: siedzący kulą się
na pryczy, pozostali kucają albo unoszą ręce, po czym wracają do zajęć.

Klipy `Hands_Up_Loop`, `Cower_Loop`, `Sitting_Cower_Loop` i `Prone_Loop` składa
`tools/bakeCivilianReactions.mjs` do `npc_reactions.glb`; potem uruchom `tools/bakeCivilianPose.mjs`.
Debug: `civilian alarm [close]`, `inmates alarm`. Testy: `civilianReactions.test.ts`.

Bez `hideSpots` kandydaci powstają z rogów i środków krawędzi podłogi oraz
okolic bloków. Odwrócone bloki uwzględniają yaw. Kandydat musi mieć podparcie,
wolną przestrzeń i trasę nawigacji. Preferencja: brak linii wzroku z wysokości
kucającej postaci, droga niemijająca zagrożenia bliżej niż `fleePassM`, następnie większa
odległość od zagrożenia pomniejszona o połowę drogi. W jednym kroku wybiera jedna osoba.
Trasę zastępuje `ArenaNavigation.reachable` (raz policzone spójne obszary): liczenie jej do każdego kandydata
zatrzymywało grę na run4 na 370 ms po pierwszym strzale. Remisy rozstrzyga
osobny `Rng.fork`, deterministycznie dla seeda. Rezerwacje wykluczają sąsiednie
miejsca i pozostają do końca pokoju. Gdy brakuje osiągalnych kryjówek, cywil
kuca na miejscu; nie przenika przez ścianę.

`CivilianPopulation.step` działa w stałym kroku sceny. Ruch używa istniejącej
nawigacji oraz kontrolera postaci Rapiera z kolizją świata. Stan do odczytu
jest serializowalny; nie zawiera Three.js ani DOM. Nie zmienia formatu zapisu runu.

Opcjonalne pole `idleClip` (`Idle_Loop` | `Idle_Talking_Loop` | `Dance_Loop`)
wybiera klip bezczynności; panika, kucanie i ragdoll działają bez zmian. Faza
klipu startuje z deterministycznym przesunięciem z id encji, więc goście nie
poruszają się synchronicznie. Pasażerowie metra (run16): `metroCommuter`
(czeka) i `metroTalker` (rozmawia), garnitury na modelu `npc_tv_crew`. Goście klubu „PULS” (run15): `clubDancer` (taniec)
i `clubPatron` (rozmowa przy barze), stroje w ciemnych tkaninach z akcentami
z palety ADR 0006, zdrowie i prędkość jak naukowiec, ale `visionRangeM` 11
i `reactionS` 0,6 (głośna muzyka). Klipy bezczynności są wypiekane w `poses.json`.

## Obrażenia i widok

Każdy cywil ma neutralną encję, `Stats`, `Health` oraz hurtbox. Grupa kolizji
Enemy pozwala istniejącym zapytaniom broni i ostrza wykryć trafienie; logika
nie rejestruje cywila w `EnemyManager`. `DamageSystem` przyjmuje wyłącznie
obrażenia gracza, w tym moce i odbite przez niego pociski. Wrogowie ani
sojusznicy nie ranią naukowców. Śmierć usuwa hurtbox i wyłącza collider,
emituje `civilianKilled { id, by }`; panika emituje `civilianPanicked { id }`.

Widok współdzieli cache modeli, klipy i wybór części stroju z postaciami hubu
(`render/npcAssets.ts`, kompatybilne eksporty w `scenes/hubNpcs.ts`). Fartuch
`top_coat` ma sterylną biel/szarość, spodnie są ciemne; akcenty zgodne z ADR 0006.
Bezczynność: `idleClip` definicji (domyślnie `Idle_Loop`), bieg: `Jog_Fwd_Loop`, schowanie: `Cower_Loop`.
W chwili śmierci dziesięć ciał Rapiera przejmuje ruch tułowia z miednicą,
głowy i po dwóch segmentów każdej kończyny. Pozycje początkowe odpowiadają fazie
klipu oraz przejścia między animacjami. Próbki przegubów z oryginalnego GLB
zapisano w milimetrach w `src/data/civilians/rig/poses.json`. Po zmianie szkieletu
lub klipów można je odtworzyć poleceniem `node tools/bakeCivilianPose.mjs`.
Ciała dziedziczą prędkość ruchu cywila. Punkt trafienia wybiera segment,
kierunek i odrzut z `damage_dealt` wyznaczają impuls. Przy braku punktu
uderzenie działa na górę tułowia. Kolana i łokcie mają zawiasy z limitem
zgięcia liczonym względem anatomicznego wyprostu.

Symulacja korzysta z kroku świata pokoju. Widok interpoluje kolejne pozycje
i kwaterniony segmentów oraz ustawia kości modelu w kolejności od rodzica do
dziecka. Warstwa `Corpse` umożliwia kontakty ze statyką i innymi ciałami
cywili. Limity, masy, tarcie, tłumienie, progi spoczynku i impuls są dostępne
w panelu `civilians.ragdoll`. Po osiądnięciu lub po upływie `maxSimS` ciało
zostaje w ostatniej pozie. Przekroczenie `maxActive` zamraża najstarsze
aktywne ciało. Po wyczerpaniu `maxBodies` najstarszy zestaw brył przechodzi
do kolejnego cywila. Jego poprzedni właściciel zachowuje pozę do końca pokoju.
W migawce `deathS` nadal zatrzymuje się na `fallDurationS`. Zakończenie
symulacji upadku wskazuje `ragdoll.frozen`. Przy pełnym budżecie fizyki
pokoju spawn przeciwnika może odzyskać najstarszy zestaw brył cywila.

## Sprawdzenie ręczne (30 sekund)

Uruchom `?scene=scientist-test&seed=scientists`. W pokoju są trzej naukowcy,
osłony i fala dwóch wrogów po 8 sekundach. Sprawdź:

- Naukowcy widzą start gracza: jedni biegną do różnych kryjówek i tam kucają, inni unoszą
  ręce albo kładą się. Strzał obok kładzie osobę z rękami w górze. Powtórzenie seeda daje ten sam wybór.
- Biały fartuch i ciemne spodnie, brak czerwonej poświaty i broni.
- Strzał, ostrze i moc zadają obrażenia; wrogowie ignorują naukowców.
- Śmiertelne trafienie przewraca ciało od uderzenia, również z kucek;
  ciało pozostaje po zabiciu wrogów i otwarciu wyjścia.
- Celownik wspomagający wybiera wrogów; żywi naukowcy nie blokują ukończenia.

Debug: `civilian spawn scientist` dodaje postać przed graczem,
`query('civilians')` zwraca HP, pozycje, stan, kryjówki i kierunki upadku.
`civilian status` wypisuje stan i pozycję każdego cywila, a `civilian kill`
zadaje śmiertelne obrażenia najbliższemu żywemu (ta sama ścieżka co trafienie gracza:
`damage_dealt` → upadek ciała → `civilianKilled`). Działa w każdej scenie pokoju
z cywilami, np. `?scene=room-test&room=run8`.
W spacerze `?scene=map-walk&map=run5` personel kliniki korzysta z tej samej symulacji i animacji ucieczki, kucania oraz śmierci, przy zatrzymanych falach wrogów.
W `?scene=ragdoll-test&debug=1` czterech naukowców stoi na schodach, podeście
i obok krawędzi. Komenda `civilian kill 1 0 0 18` trafia najbliższego żywego
cywila od lewej. Porównaj z `civilian kill -1 0 0 6`. Sprawdź kontakt biodra
ze stopniem, zgięcie kolan i łokci po spadnięciu oraz przejście gracza przez
leżące ciało. Komendą `civilian spawn scientist` dodasz kolejne postacie.
Testy opisują `civilians.test.ts`, `civilianRagdoll.test.ts` i `mapWalkCivilians.test.ts`.

## Śpiący pijani (run20)

Pole `sleeper: { clip: 'Prone_Loop' | 'Cower_Loop', wakeChance }` w definicji. Osoba z tym polem zaczyna w stanie `asleep`.

**Budzenie.** Obudzić może alarm (`alarm`) albo gracz bliżej niż `tuning.civilians.drunkWakeNearM`. Los rzucany jest raz na drzemkę, a strzał tuż obok podwaja szansę.

**Po przebudzeniu: stan `groggy`.**
- Najpierw przez `drunkStandS` wstaje.
- Potem gapi się na gracza, jeśli ten stoi bliżej niż `drunkStareM`.
- W pozostałym czasie przez `drunkCycleS` na przemian patrzy w stronę hałasu i robi chwiejne kroki: `drunkWalkMps`, zakosy `drunkWeaveRad`, klip biegu zwolniony do `drunkStrideRate`.
- Widok kołysze ciałem o `drunkSwayRad`.
- Kule tuż obok kładą go na ziemi (`prone`).
- Po `drunkCalmS` spokoju znowu zasypia.

Postawę kapsuły (stojąca, kucająca, leżąca) zwraca `Civilian.posture()`. Definicje: `squatterSleeper`, `squatterSlumped`, `squatterTalker`. Test: `tests/unit/squatters.test.ts`.

## Lokatorzy bloku (run21)

Wpis `civilians[]` pokoju może mieć `state`:
- `dead`: ciało z zerowym HP, bez hurtboxa i bez zdarzenia zabójstwa, od pierwszej klatki w zamrożonej pozie ragdolla;
- `cowering`: zaczyna w `crouching` (`Cower_Loop`); bliski gracz i hałas zerują czas spokoju, a po `tuning.civilians.residentCalmS` lokator szuka kryjówki jak zwykły cywil.

Definicja: `blockResident`. Test: `tests/unit/blockResidents.test.ts`.

## Martwe ciała i plamy krwi

Definicja cywila może mieć `bloodless: true`: jej wpisy `state: dead` leżą bez plamy krwi (np. `echoCorpse` w run27, zmarli z wycieńczenia, bez czerwieni w otoczeniu). Dla wpisów `state: dead` silnik układa miednicę nad pozycją z danych i opiera szkielet na wysokości `position.y`. Pięć wariantów w `src/data/civilians/rig/deadPoses.json` opisuje pozycje na plecach, brzuchu i boku. Każdy wariant określa skręt głowy oraz ułożenie ramion, przedramion, ud i podudzi. Seed runu i indeks cywila wyznaczają wariant, jego odbicie oraz kierunek. Ciało jest nieruchome od pierwszej klatki i nie potrzebuje brył Rapiera.

Pod tułowiem od razu widać plamę w pełnym rozmiarze. Po śmierci w trakcie gry tułów podlega fizyce. Po każdym kroku Rapiera promień skierowany w dół od środka tułowia wyznacza miejsce plamy, również po upadku na niższy poziom. Plama zaczyna rosnąć po krótkim opóźnieniu, osiąga pełny rozmiar po około 3,5 s i zachowuje ostatnią pozycję po zatrzymaniu symulacji ciała.

Rozmiar, obrót i wydłużenie plamy pochodzą z generatora runu. Widok rysuje plamy jednym `InstancedMesh`. Po zajęciu 32 miejsc kolejna plama zastępuje najstarszą. Parametry znajdują się w `tuning.civilians.blood` i `tuning.civilians.deadPose`.

W scenie `?scene=room-test&room=run21&debug=1` komenda `civilian status` pokazuje sześć plam od wejścia. Na run20 licznik zaczyna od zera. Po wpisaniu `civilian kill` i krótkiej chwili powinien pokazać jedną plamę. Zrzuty wykonuje `node tools/screens/civilianDeadShots.mjs <katalog> [pokój]`.
