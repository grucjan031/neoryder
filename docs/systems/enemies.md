# Wrogowie — F1 #08–09

## Nawigacja, ruch i animacja

Tryb areny ustala cel wroga. W jednym wsadzie na krok `EnemyManager` przekazuje
pozycje XZ i indeksy komórek do modułu Rust/WASM. Na arenach warstwowych
każda trasa schodzi po polu odległości w ustalonej kolejności. Z jej prefiksu
wróg wybiera najdalszy widoczny węzeł. Skrót sprawdza krawędzie siatki na
bieżącej powierzchni, a kapsuła o promieniu `navigationClearanceM` wzdłuż
odcinka może dotykać wyłącznie komórek tej powierzchni, połączonych krawędziami
siatki. Odcinek obok narożnika ściany lub krawędzi pomostu jest więc odrzucany
także dla pozycji ciągłych, a wróg idzie do środka najbliższej komórki trasy.
Węzeł pośredni jest oznaczany `moveGoalFinal = false`: wróg nie hamuje przed nim
i nie uznaje go za cel trybu (`goalStopM` dotyczy tylko celu końcowego).
Pola odległości celu są buforowane po 32 (FIFO), w TS i w Rust.
Między poziomami prowadzą krawędzie grafu schodów i ramp. Sojusznicy zachowują
własne `path/next`. Szczegóły pomiaru i dystrybucji zawiera ADR 0012.

Lista kandydatów do separacji zachowuje kolejność spawnu. W chwili ruchu
każdej kapsuły symulacja sprawdza rzeczywisty dystans i kierunek od sąsiada.
Jeśli w trakcie kroku ktoś pojawi się lub przemieści dalej niż margines listy,
pozostali aktorzy sprawdzą pełną grupę. Odrzut jest osobną składową prędkości.
Dron po kontakcie ze ścianą usuwa składową prędkości skierowaną w przeszkodę.
Pozostały ruch rzutuje na płaszczyznę kontaktu i sprawdza drugim przelotem
kuli, dzięki czemu może kontynuować orbitę także wzdłuż ukośnej ściany.

`tuning.enemies.pathLookaheadCells` ustala długość prefiksu.
`accelerationMps2` i `brakingMps2` ograniczają zmianę wektora prędkości.
Profil `locomotionScale` w danych skaluje te limity dla archetypu.
Prędkość dojścia uwzględnia drogę hamowania w krokach symulacji,
a `turnRateDegS` ogranicza obrót także w marszu do punktu trybu.
Krok symulacji oblicza kierunek ciała i przechył. Widok interpoluje je razem
z pozycją i prędkością. Humanoid miesza klipy idle, chodu i biegu według
prędkości. Kość kręgosłupa (lub tułów modelu zastępczego) kompensuje różnicę
między kierunkiem korpusu i celowania; laser Snajpera i tarcza zastępcza
(Boss, Tarczownik bez modelu) podążają za kierunkiem celowania, nie korpusu.
Wejście w chód z aktywnego klipu spoczynkowego nie wygasza go (bez T-pozy).
Boss hamuje do zasięgu ataku, nie do pozycji gracza. Limity przechyłu i skrętu tułowia są
w `tuning.enemies.turnLeanRad` i `torsoAimLimitRad`, dostępne w panelu debug.

Sprawdzenie w 30 sekund: `?scene=room-test&room=run6&seed=bench-ai&debug=1`.
Włącz `god` i użyj `tp 25 -25 180`. Obserwuj grupę między turbinami
i pomostami, zwłaszcza mijanie się, obrót na narożniku i hamowanie przy celu.

## Pasek zdrowia i poziom nad wrogiem

`src/enemies/overheadBar.ts` dopina do widoku każdego zwykłego wroga (bez bossa — ten ma `BossBar` w HUD) billboard: romb z poziomem (`LV`) i czerwony pasek zdrowia z jasnym „duchem” straconego zdrowia (`ghostHoldS`, `ghostRatePerS`) i błyskiem po trafieniu (`flashS`). Pasek widać do `showRangeM` od kamery, a po pierwszym zranieniu do `fadeRangeM`; nieświadomy wróg w skradaniu i martwy wróg paska nie mają. Znacznik egzekucji siedzi nad paskiem (`executeMarkerLiftM`). Wszystkie liczby: `tuning.enemies.overheadBar`.

Poziom liczy czysta funkcja `enemyLevel` (`src/enemies/enemyLevel.ts`): `1 + Poziom zagrożenia × levelPerThreat + (threatCost − 1)`. Poziom tylko informuje — statystyki rosną przez `threatModifiers` (`threat.json`: zdrowie i obrażenia wrogów). Sprawdzenie: `?scene=room-test&room=combatYard&threat=5&debug=1`, w konsoli `weaken 30`.

## Polowanie — szukanie gracza

`src/enemies/hunt.ts` (`HuntTracker`, włączany opcją `hunt: true` w `EnemyManager`; dziś w `RoomScene`, czyli w runach i misjach) daje oddziałowi wspólną wiedzę o graczu. Dopóki ktoś z oddziału widzi gracza (promień z głowy wroga, `raysPerCheck` promieni co `checkIntervalS`), słyszy jego kroki (`hearM`), strzał (`weapon_fired`, `hearShotM`) albo wymienia z nim trafienia (`damage_dealt`), wszyscy znają prawdziwą pozycję. Po `loseS` bez kontaktu wrogowie dostają w `getTarget` **przypuszczalną** pozycję:

1. _pościg_ — miejsce ucieczki: ostatnia pozycja plus ruch gracza z `predictS` (najwyżej `predictMaxM`, tylko jeśli droga jest wolna); dyrektor ustawia szyk wokół tego punktu,
2. _przeszukanie_ — gdy ktoś dotrze na miejsce (`arriveM`) albo minie `chaseS`, każdy wróg obchodzi własne punkty wokół miejsca ucieczki (kąt zależny od ID, promień rośnie od `searchRadiusM` o `searchGrowth` do `searchMaxRadiusM`, nowy punkt co `searchPointS`),
3. po `giveUpS` oddział znów namierza gracza (pokój walki nie zamienia się w chowanego).

Boss, wrogowie skradania (własna `Perception`) i tropiciele (`tracker: true`) zawsze dostają prawdziwy cel. Liczby: `tuning.enemies.hunt`. Sprawdzenie: `?scene=room-test&room=combatYard&debug=1`, schowaj się za kontenerem i obserwuj, jak wrogowie idą tam, gdzie zniknąłeś, i rozchodzą się wokół.

## Postoje: dlaczego wróg nie dochodził i co to usuwa

Bot walki (`balance:run`, [bot.md](bot.md)) wykazał 937 postojów dłuższych niż 6 s na 3318 walk, a 20 runów stanęło na wrogu, który nie miał jak dojść do gracza. Przyczyny i poprawki:

| Przyczyna                                                                                                                                                                                            | Poprawka                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drony, Haker i kule roju latały na stałej wysokości nad spawnem i nie znały trasy, więc wisiały za ścianą albo piętro wyżej.                                                                         | `Drone.route`: po `flierRoute.lostS` bez widoku gracza dron leci punktami tej samej nawigacji co piesi. Wysokość liczy od podłogi pod sobą (`groundM`), a zaklinowany na półce próbuje kolejnych pułapów `liftsM`. Komórkę pod dronem wybiera `RouteGraph.below`: musi leżeć w tym samym obszarze co cel, więc dach szafy się nie liczy. |
| Strzelec dostawał od `HuntTracker` pozycję zgadywaną i próbował do niej celować albo obok niej krążyć.                                                                                               | `getTarget().guessed`: przy pozycji zgadywanej wróg tylko maszeruje trasą.                                                                                                                                                                                                                                                               |
| Sanitariusz i wsparcie szły prosto do sojusznika lub gracza, przez ściany.                                                                                                                           | Bez wolnej linii idą trasą (`moveGoal`).                                                                                                                                                                                                                                                                                                 |
| Gdy `steer` nie znał trasy, zwracał pozycję wroga, czyli rozkaz „stój”.                                                                                                                              | Bez trasy wróg idzie wprost do celu.                                                                                                                                                                                                                                                                                                     |
| Kule roju pojawiały się w ścianie, gdy punkt na pierścieniu gniazda był zasłonięty.                                                                                                                  | Taka kula startuje ze środka gniazda. Punkt wewnątrz mebla liczy podłogę od jego wierzchu, a kula dotykająca bryły od razu się od niej odsuwa (`Drone.findCeiling`, `clearSpawn`). Wcześniej mebel był dla niej „stropem” i powstawała w jego środku (run21, rower).                                                                     |
| Wieżyczka jezdna traciła całą prędkość na każdej spoinie klocków podłogi i dalej pełzła.                                                                                                             | Poślizg musi trwać `wheels.slipS` (0,08 s), zanim zetnie prędkość.                                                                                                                                                                                                                                                                       |
| Do gracza w ciasnym kącie poza siatką nawigacji, na stole albo skrzyni trasa nie miała końca, więc wrogowie wręcz szli i szli, zamiast bić. Takie miejsce dawało nietykalność.                       | `Assaulter.atHand`: cel w zasięgu ciosu, z wolną linią i najwyżej `reachUpM` ponad zasięgiem pionowym, kończy marsz. Piętro wyżej dalej jest bezpieczne.                                                                                                                                                                                 |
| Truciciel, Sanitariusz i wsparcie cofały się od gracza bliższego niż ich zasięg, nawet gdy stał za ścianą. Trasa ciągnęła je do przodu, cofanie do tyłu, a drżący wróg zatykał przejście całej fali. | Cofanie tylko przed graczem, którego widać (`medic.ts`, `support.ts`).                                                                                                                                                                                                                                                                   |
| Strzelec na trasie odbijał się krokiem w bok od narożników mebli.                                                                                                                                    | Na węzłach trasy idzie prosto; próba ściany działa tylko poza trasą.                                                                                                                                                                                                                                                                     |
| W pokojach z niskim stropem (mieszkania run21) wysokość zawisu sięgała ponad sufit. Drony krążyły po dachu, nie dało się ich zabić i fala nie miała końca.                                           | `Drone.findCeiling`: zawis zatrzymuje się pod stropem, także po przestawieniu i na trasie.                                                                                                                                                                                                                                               |
| Wzywacz przy ścianie przyzywał drony w murze. Mur sięgał stropu, więc dron liczył podłogę od jego wierzchu i zostawał na dachu (run21, run przerwany po 420 s).                                      | `summonNow`: gdy punkt okręgu zasłania mur, dron startuje nad Wzywaczem. `Drone.findCeiling`: bryła wyższa niż pułap lotu to ściana, a nie mebel, więc podłoga się nie zmienia.                                                                                                                                                          |
| Trasa wchodziła na schody z boku, na próg 0,4 m. Pieszy sobie radził, a wieżyczka na kołach podjeżdżała tam bez końca (run28: 44 s na dolnym pokładzie).                                             | Krawędź siatki z progiem wyższym od koła znika, jeśli istnieje łagodny objazd (`arena.navWheelStepM`, `navSteepDetour`). Gdy próg jest jedyną drogą, podwozie po nieudanym podejściu powoli się na niego wspina (`wheels.climbS`). Zjazd z progu do 0,5 m jest zawsze dozwolony.                                                         |
| Strzelec na schodach szukał miejsca do wychylenia na wysokości swoich stóp, czyli w powietrzu nad niższymi stopniami. Zbiegał na dół i zaczynał od nowa (run10).                                     | Punkt taktyczny musi mieć podłogę najwyżej 0,5 m niżej (`coverGroundProbeM`).                                                                                                                                                                                                                                                            |
| Dron jest szerszy niż człowiek i w wąskiej komórce przy regale nie docierał do jej środka, więc nie dostawał następnego węzła.                                                                       | `EnemyBatch`: latający bliżej niż `arena.flierPassM` od środka własnej komórki leci do kolejnej.                                                                                                                                                                                                                                         |
| Ostatni wróg szedł przez całą mapę krokiem walki.                                                                                                                                                    | Dobieg `enemies.hurry`: dalej niż 18 m od gracza prędkość ×1,4 (wieżyczki: `hurryScale` 2,4 i 2,6 w danych), zwykły krok od 13 m. Modyfikator `Stats` o źródle `hurry`.                                                                                                                                                                  |

`StrandedWatch` (`src/enemies/stranded.ts`) to siatka bezpieczeństwa pokoi runu. Wróg z trasą do gracza, który przez 9 s nie oddalił się w poziomie o 0,8 m, nie atakuje i jest poza wzrokiem gracza, wchodzi od nowa z ukrytego punktu spawnu. Nigdy nie znika ani nie pojawia się w kadrze. Wyjątkiem jest wróg tkwiący w nieruchomej bryle (`buriedInWorld`): po `stranded.buriedS` (1,5 s) wchodzi od nowa także na oczach gracza, bo nie da się go trafić, a sam nie wyjdzie. Bossowie i stacjonarne wieżyczki są wyłączone.

## Uczciwość ataków

- **Wypad wręcz** (`lunge` w danych wroga: `rangeM`, `speedMS`, `approachScale`, `trackDegS`, `lockS`). Wróg zaczyna zapowiedź z `rangeM`, w jej trakcie podchodzi i obraca się za graczem, a na `lockS` przed ciosem zamraża kierunek i doskakuje. Wcześniej stał przez całą zapowiedź, więc idący gracz (7 m/s) zawsze był poza zasięgiem i wrogowie wręcz nie zadawali prawie nic. Wypad wymaga wolnej linii i różnicy wysokości do `lunge.levelM`. Na szarżę gracza wróg odpowiada wcześniej: zasięg rośnie o drogę z `anticipateS`, najwyżej o `anticipateM`. Doskok w bok, blok i parowanie działają jak przy zwykłym ciosie.
- **Wyprzedzenie strzału** (`lead` w `difficulty.json`, `tactics.leadPoint`): Strzelec i dron celują częściowo tam, gdzie gracz będzie. Pociski są wolne i widoczne, więc zmiana kierunku wystarcza. `leadMaxS` ogranicza przewidywanie. Wrogowie z `aimLockS` strzelają dokładnie w zapowiedziany punkt.
- **Ataki spoza kadru** (`enemies.rear`): spoza stożka ±55° od kierunku patrzenia atakuje naraz najwyżej jeden wróg. Pozostali podchodzą i czekają, nie blokując kolejki tokenów wrogom przed graczem.
- **Znaczniki ataków** (`vfx.threatRadiusM` 40, `threatMaxIndicators` 6): każda zapowiedź i każde celowanie spoza ±40° ma znacznik kierunku na HUD, także od snajpera i moździerza z daleka.
- **Boss w pościgu** omija przeszkody (`bossLookAheadM`), a gdy przez `bossStuckS` nie przesunie się o `bossStuckM`, atakuje z miejsca mimo odległości. Wcześniej boss bez pola `approach` szedł prosto na gracza i Złomiarz potrafił stanąć między skrzyniami na resztę walki.
- **Celowanie a trasa**: strzelec z linią strzału, który zaczął zapowiedź, kończy ją strzałem. Wcześniej trasa do gracza przerywała ok. 10% zapowiedzi, gdy gracz stał bliżej niż ulubiony dystans strzelca.
- **Wypadnięcie z mapy**: wróg niżej niż `stranded.fallenM` pod najniższą bryłą pokoju wraca przez ukryty punkt spawnu, a Pająk ląduje na faktycznym podłożu. Wcześniej na rampie run7 lądował pod posadzką, spadał bez końca i fala nigdy się nie kończyła.
- **Śmierć w środku kroku**: wróg zabity przez własny cios (parowanie, odbicie) kończy krok bez ruszania usuniętych brył. Wcześniej boss zabity w ten sposób zawieszał fizykę i cały run.

## Łowca (`hunter`)

Szybki tropiciel wręcz (dane `src/data/enemies/hunter.json`, archetyp `assaulter`, osobny model `enemy_hunter` w skali `modelScale` 0,92: smukły, bez grzebienia, antenka-tracker, pazury na przedramionach, peleryna): mało zdrowia, krótka zapowiedź ciosu, zawsze próbuje zajść z flanki (`flankChance: 1`) i nie gubi tropu przy polowaniu (`tracker: true`). W pulach Kurogane i Bulwaru od warstwy 2. Sprawdzenie: `?scene=room-test&room=combatYard&debug=1`, w konsoli `spawn hunter`.

## Płynny chód modeli

### Dwie warstwy humanoidów UAL

`EnemyView.render(alpha, frameDt, aimPitch?)` przyjmuje opcjonalny kąt w radianach
(dodatni w górę). Dalej sprawdza opcjonalne `current.aimPitch`, potem `current.aim` względem lufy
z definicji, a przy braku punktu przyjmuje zero. Azymut wyznacza interpolowany
`yaw`. Kąt w pionie do ±40° dzielą kręgosłup i ramiona. Głowa ma własną korektę,
a strzał zachowuje pionowy odrzut klipu.

W pierwszym `onBeforeRender` klatki mikser ustawia pozę bazową. Przy celowaniu
i strzale Strzelca pracuje maska od `DEF-spine001` w górę. Dolna maska obejmuje
`DEF-hips` i obie nogi do palców. Każda instancja przechowuje własne interpolatory,
a ścieżki pozostają wspólne. Chód i bieg dzielą fazę liczoną z drogi. Powyżej
100° faza odwraca kierunek, powrót następuje poniżej 85°. Przy ruchu w bok
krok jest krótszy, miednica skręca najwyżej o 65°, a trzy odcinki kręgosłupa
dzielą korektę obrotu. W podporze cel kostki cofa się względem modelu o przebytą
drogę. Dwuczłonowa kinematyka kieruje kolano w stronę nóg. Po zatrzymaniu
stopy kolejno dochodzą do rozstawu spoczynkowego. Obrót w miejscu powyżej
35° wyzwala dwa kroki. Parametry zawiera `tuning.enemies.directionalGait`.

Po warstwach widok nakłada `CoverPose`, stawy powalenia i reakcję na trafienie,
przelicza macierze, położenie tarczy i prześwity, po czym odświeża szkielet.
Prześwit tarczy liczy się w komórkach 12 × 6, więc wygięta tarcza (Pancernik) zostaje przy dłoni,
a odsuwa ją tylko ten fragment, który część ciała faktycznie zasłania.
Hitboxy wciąż korzystają z wcześniejszego wypieku i kierunku `bodyYaw`.
Test `animationLayers.test.ts` mierzy różnicę między środkami kapsuł a pozą widoku.

`node tools/enemies/extractEnemyAnimations.mjs` odtwarza `enemy_animations.glb`
z Quaternius UAL (CC0). Wspólny bufor `loadEnemyAnimations()` udostępnia
`Crouch_Idle_Loop`, `Crouch_Fwd_Loop`, `Pistol_Aim_Up`, `Pistol_Aim_Down`,
`Pistol_Reload`, `Sprint_Loop` i `Roll`. To biblioteka bez siatek. Przy wypieku
hitboxów należy ją wykluczyć z listy modeli. Pozy celowania korygują łokcie. Brak pliku lub pozy pozostawia obliczanie kąta na kręgosłupie i barkach.

### Dotychczasowy ruch modeli poza warstwami

Widok modelu GLB (`EnemyView.smoothGait`, `applyGaitMotion`) wygładza obrót korpusu wykładniczo (`yawSmoothS`) zamiast skręcać ze stałą prędkością, wygładza prędkość mieszania klipów chodu i biegu (`speedSmoothS`), pochyla sylwetkę w przód w biegu i przy przyspieszaniu (`forwardLeanRad`, `accelLeanRad`), a w rytmie kroku buja biodrami (`swayRad`, `bobM`). Liczby: `tuning.enemies.gaitMotion`; modele zastępcze bez miksera tego nie używają.

## Z16 — Wieżyczka i Dron-haker

| Pole                  | Wieżyczka (`turret`)                                | Dron-haker (`hacker`)               |
| --------------------- | --------------------------------------------------- | ----------------------------------- |
| HP / koszt zagrożenia | 70 / 3                                              | 24 / 2,5                            |
| Ruch / obrót          | podwozie do 2,8 m/s / głowica 45°/s                 | 4,5 m/s / 360°/s                    |
| Zasięg                | 20 m                                                | 15 m, dystans preferowany 9 ± 2,5 m |
| Telegraf / odnowienie | 0,9 s / 2 s po serii                                | 1,2 s / 5 s                         |
| Atak                  | 3 pociski po 10 obrażeń co 0,3 s, 60 m/s, życie 4 s | wiązka 2 obrażeń i `jammed` na 3 s  |
| Chwyt / odrzut        | nie / odporność 1                                   | tak (5 kg) / odporność 0            |

Wieżyczka (`Turret extends Gunner`) korzysta z maszyny stanów Strzelca. Domyślnie jeździ (`drive`, sekcja
„Wieżyczki jezdne” niżej); na stałym stanowisku (`stationary`, w danych spotkania `mounted`) pomija ruch,
grawitację kontrolera i separację oraz odrzut, zachowując punkt spawnu. Zamiast pasma
`preferredRange ± rangeTolerance` zaczyna celowanie, gdy cel jest widoczny, w zasięgu
`attackRange` (20 m) i głowica jest obrócona w jego stronę (`turnRateDegS` 45°/s); nie unika doskoku
(`dash_used`) i nie szuka osłony. Dane muszą mieć dokładnie jedno z pól `stationary: true` albo `drive`
oraz `grabbable: false`, `knockbackResist: 1` (walidacja schematu). Rozrzut `spreadDeg` = 0. Pociski lecą zgodnie z yaw głowicy, ograniczonym także podczas serii;
laser pokazuje ten sam kierunek. Głowica z lufą obraca się niezależnie od
podwozia. Materiały `enemy`/`enemyGlow` zachowują czerwień i obrys.
Kontry: flankowanie, parowanie zwykłego pocisku `#gun`, Wykończenie;
Pchnięcie zadaje obrażenia i może ogłuszyć, ale nie przesuwa.

Haker dziedziczy lot, kolizje i tokeny strzału Drona. Lata na 2,6 m,
krąży z prędkością 25°/s. W telegrafie zawisa i śledzi gracza czerwoną
linią. Po telegrafie (`hack.hackTelegraphS` 1,2 s, stan `aim`; potem jedno „strzelenie” w `burst`)
raycast długości `attackRange` (15 m) po grupach World i Player musi trafić hurtbox gracza (sensory
bez hurtboxu są pomijane); ściana blokuje wiązkę. Obrażenia (tag `#hack`, kwota ze `Stats.damage` = 2)
i status `jammed` (`hack.durationS` 3 s) idą przez `DamageSystem`, zatem nietykalność,
śmierć i osłony nie przepuszczają zagłuszenia. Kolejny telegraf możliwy po `hack.hackCooldownS` = 5 s
od strzału. Każde obrażenie otrzymane w stanie `aim` przerywa telegraf (przejście w `cooldown`)
i rozpoczyna pełne 5 s odnowienia (także przy ogłuszeniu); w pozostałych stanach nie ma wpływu.
Kontry: strzał przerywający zapowiedź, broń dystansowa, Błyskawica.
Widok używa modelu `enemy_hacker` (spodek z talerzem nadajnika, trzy anteny, obrotowy `rotor_ring`; model ma własny węzeł `antenna`, więc proceduralna antena jest dokładana tylko przy braku modelu). Wariant zastępczy to proceduralna antena (`drone.antenna`:
ciemny maszt z poprzeczką, czerwony talerz, świecący pierścień nadajnika i czubek),
również w wariancie zastępczym. Wieżyczka (`TurretView`) jest proceduralna: ośmiokątny
cokół na trzech wspornikach, kolumna z pierścieniem światła, obrotowa głowica
(`turretHead`) z osłonami bocznymi, dwiema lufami (`barrel`) od przodu obudowy do
`muzzle` z danych i okiem czujnika (`eye`), które pulsuje w stanie `aim`; po strzale
lufy cofają się o 6 cm (czysto wizualne stałe w widoku). Wszystko pozostaje czerwone.

Kurogane: haker ma wagę 1 w combat i elite; wieżyczka 1 w combat i 2 w elite.
Istniejący wspólny `unlockLayer.turret: 4` odblokowuje ją od warstwy 4
w obu pulach. Zmiana pul zmienia składy dla dawnych seedów; deterministyczność
dla jednakowych danych i seeda pozostaje. Nie zmieniono asercji zapisanych fal.

Arena (Z18): Dron-haker występuje w falach 5, 8 i 10 po 1 sztuce oraz w fali
12 w 2 sztukach. Wieżyczka występuje w falach 6, 9 i 11 po 1 sztuce oraz w fali
12 w 2 sztukach. Pierwsze cztery fale i punkty spawnu pozostają bez zmian.
Test `arenaTurretSpawns.test.ts` sprawdza na rzeczywistej arenie, że wieżyczka
z każdego punktu w 6 s dojeżdża do linii strzału i ostrzeliwuje gracza. Widoczność zależy od pozycji gracza: filary i niskie osłony nadal
blokują linię strzału; nie każdy punkt obejmuje pozycję startową gracza zasięgiem.

Komendy `spawn turret 1` i `spawn hacker 1` używają istniejącego rejestru
w pokoju, arenie i ai-test. Testy: `enemiesZ16.test.ts`, `threat.test.ts`,
`hud.test.ts`, `status.test.ts`. Pokój, arena i ai-test przekazują
`statuses: this.statuses` w zależnościach mocy (patrz `docs/api.md`).
Test headless w `roomScene.test.ts` sprawdza, że `jammed` gracza odmawia
Pchnięcia z `power_denied.reason: 'jammed'` bez kosztu energii, a po wygaśnięciu
pozwala użyć mocy. Raport `docs/balance.md` obejmuje oba nowe archetypy;
bramka TTK paczki ×5 w otwartej przestrzeni przechodzi bez strojenia ich danych.
Ocena wyglądu i feel należy do Architekta; nie wykonano Playwrighta ani buildu.

## Wieżyczki jezdne

`turret` i `laserTurret` mają blok `drive`: czterokołowe podwozie z własnym kierunkiem, prędkością i kołysaniem
(`src/enemies/wheelDrive.ts`, czysta symulacja). Wchodzą na arenę z tych samych punktów co reszta wrogów i jadą.

- **Stanowisko:** punkt z linią strzału z wylotu, w paśmie `standoffM`, poza wąskim przejściem i z dala od innych wrogów.
  Po każdej serii przejazd o `relocateM` na kolejne. Bez linii strzału jedzie trasą nawigacji, a w misjach bez nawigacji
  prosto do celu z objazdami.
- **Strzał:** zapowiedź rusza dopiero `settleS` po zatrzymaniu, więc sygnał, laser i czasy ataku są takie jak wcześniej.
  Głowica celuje w trakcie jazdy, ale podczas zapowiedzi i ognia podwozie stoi.
- **Teren:** próg wyższy niż `maxStepM`, urwisko i bieg stromszy niż `maxSlopeDeg` są ścianą. Schody run pokonuje wolniej
  (`enemies.wheels.slopeScale`).
- **Bez klinowania:** wykrywanie braku postępu, cofnięcie i objazd (`stuckS`, `backOffS`), ustępowanie pieszym (`yieldS`),
  przeciskanie w zatorze (`jamS`), krótka histereza widoczności celu (`contactS`).
- **Widok:** `RoverChassis` obraca koła o przejechaną drogę (`chassis.left/right`), pochyla podwozie z podłożem (`grade`)
  i kadłub przy ruszaniu i hamowaniu (`pitch`). Kierunek głowicy liczony jest w świecie.
- **Dźwięk:** `enemy_drive { id, cue: 'roll' | 'brake', point }`, reguły `turretRoll` i `turretBrake`, napis „Jadąca wieżyczka”.

Liczby zachowania: `drive` w danych wroga i `tuning.enemies.wheels`. Pomiar w `tests/unit/wheeledTurretRooms.test.ts`:
jazda za przestawianym graczem w ośmiu pokojach bez postoju dłuższego niż limit testu. Próba: `?scene=ai-test`, `spawn turret 2`.

**Stałe stanowiska.** Spotkanie z `mounted: ["turret"]` i `deployment` wystawia wieżyczkę nieruchomą (`mountedDefinition`:
bez `drive`, model `drive.mountModel`). `MountPosts` stawia ją uśpioną od wczytania misji: zgaszone oko, bryła jest przeszkodą.
Start spotkania podmienia ją w tym samym miejscu, więc nic nie wyrasta przy graczu.

| Użycie                                                                  | Tryb   | Powód                                                                 |
| ----------------------------------------------------------------------- | ------ | --------------------------------------------------------------------- |
| fale runu, aren i trybu swobodnego                                      | jezdna | zwykły wróg fali                                                      |
| M03 (`posterunek-magazynu`, wieża magazynu), M06, Z02, M07, M17         | jezdna | wsparcie oddziału na otwartej podłodze                                |
| M12 `inspekcja` (laserowa), M15 `napor`                                 | jezdna | patrol i kolejne fale natarcia; w M15 punkt poza wzrokiem gracza      |
| M01 (obie osłony masztów i straż), straż M03                            | stała  | pilnują masztu i terminala, widać je z daleka jako uśpione            |
| M02 (rampa, osłona suwnicy), M10 i Z04 (balkon archiwum)                | stała  | stanowiska na rampie i balkonie, z których nie ma zjazdu              |
| M12 `wiezyczki`, M13 (wieże), M16 (gródź i alarmy), M20 (anteny, szyny) | stała  | wieże opisane w fabule i premiach („zniszcz cztery wieżyczki…”)       |
| `engineerTurret` Inżyniera                                              | stała  | powstaje 2,5 s na oczach gracza z paskiem i widmem, można ją przerwać |
| samouczek i `melee-test`                                                | —      | emiter pocisków treningowych, nie wróg                                |

**Spawn poza wzrokiem.** Pokoje, areny i misje wybierają punkt poza kadrem albo zasłonięty ścianą (`outOfView`,
`pickHiddenSpawn` w `src/world/arenaSpawns.ts`). Gdy gracz widzi wszystkie punkty, wróg pojawia się w dalszej połowie.

## Chwyt i przejęcie ciała (F2-09)

`enemySchema.grabbable?: boolean` określa podatność na Chwyt. Brak pola oznacza
odmowę. Szturmowiec, Strzelec, Snajper, Dron, Dron-haker i Tarczownik mają `true`;
Egzekutor, Wieżyczka i boss mają `false`. Nie jest to status: system mocy nie nakłada bezpośrednio
ogłuszenia ani innych statusów.

`Enemy.grabTarget?()` (wszystkie wbudowane archetypy poza bossem) udostępnia ciało Rapiera,
masę i `setControlled(boolean)`; `EnemyManager.grabTargets()` filtruje martwych
i usuniętych. Przejęcie natychmiast przerywa telegraph/swing/aim/burst, usuwa
aktywny hitbox, punkt celowania i token lub oczekiwanie w kolejce dyrektora.
Snapshot `controlled` jest `true` podczas chwytu i lotu. Wrogowie odczytują
wtedy pozycję z fizyki, bez własnego ruchu, ataków i próśb o token. Tarczownik
opuszcza tarczę, więc rzut i trafienia podczas przejęcia przechodzą normalnie.
Kapsuły mają zablokowany obrót, aby dynamiczny lot nie przechylał kontrolera.
Po `world.step()` scena wywołuje `manager.captureControlled()`, aktualizując
bieżące snapshoty przed interpolacją; model nie zostaje o krok za wiązką.

Dron przy przejęciu czasowo zmienia swój hurtbox z sensora w ciało kolidujące;
po zwolnieniu przywraca sensor. Trafienie lecącą skrzynią w normalnie latającego
Drona jest wykrywane przelotem kształtu także wobec sensora. Lądowanie kończy
przejęcie i przywraca `idle` żywemu wrogowi; od kolejnego kroku działa zwykłe AI
(Dron wraca na swój pułap). Statusy, jeśli nadal aktywne, ponownie ograniczają
AI zwykłą ścieżką. Śmierć nie jest nadpisywana przez `idle`.

Podczas `controlled` handlery obrażeń nie uruchamiają odrzutu ani zmiany stanu;
same obrażenia i statusy nadal działają. Zwolnienie od razu zachowuje aktywne
ogłuszenie z `StatusQuery`, a parowanie Egzekutora jest wyłączone podczas
przejęcia. Kolejny Chwyt pomija wroga już przejętego przez dowolną instancję.
Dron ma jawną `drone.massKg` = 5 kg (limit chwytu i masa fizyczna). Po przejęciu
jego ciało odzyskuje odstęp `skinM` od świata, dzięki czemu może wznieść się
z podłogi przy ścianie i wznowić orbitę. Nie zmienia to zwykłej pracy AI.

Reset mocy przywraca typ ciała i CCD przed usunięciem wrogów przez scenę.
Śmierć lub despawn przejętego celu odłącza go od Chwytu natychmiast.
Testy: `grabPower.test.ts`, scena: `?scene=grab-test`; dotychczasowe testy AI
zachowują asercje.

Szturmowiec (`assaulter`) naciera z pałką elektryczną. Ma 60 HP, porusza się
z prędkością 4,2 m/s, zatrzymuje się 1,8 m od celu i zapowiada cios przez 0,4 s.
Aktywny wymach trwa 0,12 s i zadaje 15 obrażeń przez `Hitbox` oraz `DamageSystem`.
Źródłem zdarzenia `damage_dealt` jest encja wroga. Jeden wymach trafia cel raz;
odejście poza zasięg lub poza obszar przed wrogiem pozwala uniknąć ciosu.

## Dane i rejestr

`src/data/enemies/*.json` ładowane są przez rejestr i walidowane `enemySchema`
z zod. `id` określa wariant, `kind` wybiera implementację archetypu.
`enemyRegistry` to mapa id → fabryka; `availableEnemyIds()` podaje dostępne id,
a `createEnemy(ctx, deps, id, position)` tworzy wroga. Nieznane rodzaje,
powtórzone id i niepoprawne dane zatrzymują ładowanie.

Wspólne pola: `maxHealth`, `moveSpeed`, `turnRateDegS`, `attackRange`,
`telegraphS`, `swingActiveS`, `recoveryS`, `cooldownS`, `damage`,
`knockbackResist` (0–1), `stunOnHeavyS`, `repathJitter`.
Blok `body` zawiera geometrię kapsuły ruchu, hurtboxów i ciosu, odstęp kontrolera
oraz tłumienie odrzutu. Blok `animation` zawiera długość kroku, kąty kończyn,
przechył ogłuszenia i pulsowanie pałki. Te bloki są opcjonalne w schemacie
ogólnym; Szturmowiec wymaga `body`, a jego dane dostarczają również `animation`.
Zdrowie, prędkość oraz obrażenia korzystają ze `Stats`.

## Symulacja i maszyna stanów

`Assaulter` nie importuje Three.js i nie dotyka DOM. `step(dt)` działa w stałym
kroku symulacji; `dt=0` nie zmienia stanu. Snapshoty `previous/current`
przechowują pozycję stóp, yaw, stan, czas stanu, prędkość i przebytą drogę.

```mermaid
stateDiagram-v2
  idle --> chase: cel dostępny
  chase --> idle: brak celu
  chase --> telegraph: zasięg, obrót i odnowienie gotowe
  telegraph --> swing: telegraphS
  swing --> recovery: swingActiveS
  recovery --> chase: recoveryS
  chase --> stunned: ciężki cios lub duży odrzut
  telegraph --> stunned: ciężki cios lub duży odrzut
  swing --> stunned: ciężki cios lub duży odrzut
  recovery --> stunned: ciężki cios lub duży odrzut
  stunned --> chase: stunOnHeavyS
```

Przejście `chase → telegraph` wymaga ponadto tokenu `melee` dyrektora (gdy scena go ma, patrz niżej),
obrotu do celu w obrębie jednego kroku obrotu i `cooldown` = 0. Dodatkowe przejścia do `stunned`:
zdarzenie `melee_parried` z wrogiem jako atakującym (parowanie gracza; stun `tuning.melee.meleeParryStunS`
i odrzut `meleeParryKnockback × (1 − knockbackResist)`) oraz status `stunned`. Unik przed ciężkim ciosem
gracza (`melee_swing`, stage `heavy`) wraca ze stanów `idle`/`chase`/`telegraph` do `chase` (opis w `difficulty.md`).
Z flagą `controlled` (Chwyt) wróg nie wykonuje własnego kroku.
Wejście w `telegraph` emituje `enemy_telegraph { id, kind: 'swing', durationS }`
(`kind: 'heavy'`, gdy `attackTags` zawiera `#heavy`, np. Egzekutor).
Kierunek ciosu zostaje ustalony przy zapowiedzi: wróg nie śledzi celu podczas
telegrafu ani wymachu. Zapytanie Rapiera przed wrogiem wybiera hurtbox gracza;
przed trafieniem sprawdzany jest też dystans do aktualnej pozycji celu.
Odnowienie `cooldownS` zaczyna się przy wejściu w `recovery` i biegnie równolegle
z regeneracją po ciosie. Wróg może ponownie zapowiedzieć atak dopiero po obu.

Pościg obraca wroga z ograniczeniem `turnRateDegS`. Promień na wysokości ciała
sprawdza ściany w `tuning.enemies.wallProbe`; przeszkoda wywołuje ruch boczny.
Stronę i odstęp kolejnego sprawdzenia wybiera strumień wroga (`fork('ai')` strumienia spawnu, patrz „Determinizm”).
`repathJitter` rozprasza momenty kolejnych prób. To lokalne omijanie przeszkód,
bez pathfindingu grafowego. Sąsiedzi z managera odpychają się wewnątrz
`tuning.enemies.separationRadius`; kolizje kapsuł dodatkowo ograniczają nakładanie.
Separacja działa również podczas ataku i ogłuszenia. Gdy spawn umieści kapsuły
w tym samym miejscu, filtr kontrolera pozwala im wyłącznie oddalać się od siebie
do chwili rozdzielenia; później przywraca zwykłe kolizje.

## Wspólne ciało i obrażenia

`EnemyBody` udostępnia ruch po ziemi z grawitacją, próbę ściany i odrzut.
Kinematyczna kapsuła w `CollisionGroup.Enemy` współpracuje z character controllerem
Rapiera. Dwa dodatkowe sensory przyjmują obrażenia: kapsuła tułowia ×1 i kula
głowy ×1,5. Wszystkie collidery są związane z encją przez `EntityRegistry`;
tylko sensory należą do `Hurtboxes`. Ciało i hurtboxy poruszają się razem.
Scena wykonuje **jeden** `world.step()` po krokach gracza i managera.

`damage_dealt` dla własnego id dodaje impuls z pola `knockback`,
skalowany przez `1 - knockbackResist`, z wykładniczym tłumieniem z danych.
Kierunek pochodzi z `dir`; przy `null` można go odtworzyć z pozycji celu będącego
atakującym. Nieznany kierunek pomija sam odrzut. Tag `PIERCE_BLOCK_TAG`
lub impuls co najmniej `tuning.enemies.stunKnockback` przerywa aktualny atak,
przełącza stan na `stunned` i emituje `enemy_stunned { id, durationS }`.
Ponowne ogłuszenie odświeża czas. Ogłuszony wróg nie atakuje.

Mocny impuls lub kierunek w górę nadaje chodzącym prędkość pionową
(`knockbackLiftRatio`, `knockbackMaxLiftSpeed`). Przy rzeczywistym kontakcie
ze ścianą Rapier podaje punkt i normalną. Jeśli odrzut w stronę ściany ma co
najmniej `wallSlamMinSpeed`, składowa normalna odbija się z `wallSlamBounce`.
Zderzenie dodaje `wallSlamExtraStunS` do ogłuszenia, zadaje obrażenia `#wall`
i wyzwala `enemy_wall_slam`, iskry, wstrząs kamery i hitstop. Drony korzystają
z istniejącego testu kolizji kuli ze światem.

Zdarzenie `enemy_killed` z `DamageSystem` przełącza dowolny stan na `dead`.
Collidery ruchu i hurtboxy są usuwane podczas obsługi zdarzenia. Model humanoida
lub drona pochyla się i przesuwa w kierunku ostatniego trafienia przez
`deathCollapseS` (0,14 s), po czym ustępuje miejsca głównej fali odłamków.
Egzekucja i śmierć wieżyczki używają natychmiastowego rozpadu. Po
`tuning.enemies.corpseS` manager sprząta pozostałe zasoby wroga.

`EnemyManager`: `spawn(id, position)`, `step(dt)`, `forEach(cb)`, `despawnAll()`,
`dispose()`, `grabTargets()`, `captureControlled()`, `setSpawnModifiers(mods)`, pola `difficulty` i `director`.
Utrzymuje wspólną listę sąsiadów, wywołuje AI w kolejności spawnu, usuwa zwolnione
instancje, a dopiero potem krokuje dyrektora (`director.step(dt)`). `despawnAll()` zeruje licznik spawnów
i resetuje dyrektora. Sam nie krokuje świata ani `DamageSystem` — robi to właściciel.
`EnemyDependencies.spawnEnemy` (dla wezwań bossa) deleguje do `spawn`.

Wrogowie z `moveGoal` (tryb Podboju, `docs/systems/modes.md`) maszerują do celu, dopóki gracz jest dalej niż
`tuning.modes.conquest.detectRangeM` (lub `carry.defendRangeM` przy nośniku Skoku), bez taktyk i bez tokenów;
`setCarry` dodaje modyfikator `moveSpeed` typu `mult` ze źródłem `heistCarry`.

### Determinizm (Rng)

`Rng` to generator 32-bitowy (mulberry32: `state += 0x6D2B79F5`, mieszanie jak w `core/rng.ts`);
`fork(label)` = nowy `Rng` z ziarna `hashSeed("<ziarno liczbowe rodzica>:<label>")`, niezależny od liczby
losowań rodzica. Wrogowie: `manager.spawn` tworzy `ctx.rng.fork('spawn:<n>')` (`n` od 0, rośnie z każdym spawnem,
zerowane przez `despawnAll`), a wróg bierze z niego `fork('ai')`. Dyrektor ma osobne `fork('coordination')`.
Kolejność losowań wroga (zmiana kolejności zmienia przebieg tego samego seeda):

- Dron/haker: w konstruktorze `chance(0.5)` (kierunek krążenia: sukces = +1); w `fire`: `float(−s, s)` yaw, potem pitch;
  dron przy wyborze drogi z narożnika losuje `float(0, 2π)` jako przesunięcie kątowe próbek.
- Strzelec/Snajper/Wieżyczka: wejście w `reposition` — `chance(0.5)` (strafe); `fire` — yaw, potem pitch (`float(−s, s)`);
  próba ściany `steer`: `float(0, repathJitter)` po każdej próbie; osłona: `chance(coverUse)`, potem `float(0, 2π)`; wychylenie bez losowania;
  z mapą osłon wybór punktu i czasy ukrycia biorą osobny strumień `fork('cover')`;
  unik doskoku: `chance(dashDodgeChance)`, `chance(0.5)`; początek okna presji: `chance(groupAttack)`;
- Szturmowiec/Tarczownik/Egzekutor: próba ściany — `chance(0.5)` (strona omijania) tylko gdy ściana, i zawsze `float(0, repathJitter)`;
  flankowanie: `chance(flankChance)`, `chance(0.5)`, `float(flankMinDeg, flankMaxDeg)`; unik: `chance(heavyDodgeChance)`;
- boss: `pick(wzorce dostępne w danej chwili)` przy rozpoczęciu wzorca; przy wezwaniu `shuffle(punkty spawnu)` lub `float(0, 2π)` (pierścień).

## Render i animacja

`EnemyView` ładuje GLB wskazany przez `definition.model` do cache i klonuje
szkielet przez `SkeletonUtils.clone`. Każdy humanoid ma własny `AnimationMixer`,
kości i akcje; geometria, materiały stylu oraz `AnimationClip` są współdzielone.
`applyStyle` obejmuje `SkinnedMesh`; standardowe materiały stylu i normalne
obsługują skinning także w przebiegach obrysu i bloom. Materiały źródłowe są
zwalniane po stylizacji, a zasoby szkieletu pojedynczego klona przy `dispose()`.
Brak modelu lub `loadModels=false` zachowuje animację proceduralną zastępczych
brył. Dron nadal korzysta z `DroneView`.

Model patrzy w +Z. Pozycja i yaw interpolują się według `alpha`, z najkrótszą
drogą obrotu. Czysta funkcja `selectEnemyAnimation` wybiera klip ze snapshotu:

| Stan                        | Klip                                                      |
| --------------------------- | --------------------------------------------------------- |
| Bezczynność / recovery      | `Idle_Loop`; strzelcy `Pistol_Idle_Loop`                  |
| Chase / reposition z ruchem | `Walk_Loop` do połowy `moveSpeed`, powyżej `Jog_Fwd_Loop` |
| Telegraph                   | `Sword_Idle`; Tarczownik `Punch_Enter`                    |
| Swing                       | `Sword_Attack`; Tarczownik `Punch_Cross`                  |
| Aim / cooldown strzelca     | `Pistol_Aim_Neutral`                                      |
| Burst                       | `Pistol_Shoot`, ponawiany przy resecie `shotTimeS`        |
| Stunned                     | `Hit_Chest`, jednorazowo                                  |
| Controlled                  | `Hit_Head`, jednorazowo (ogłuszenie ma pierwszeństwo)     |
| Dead                        | kierunkowy upadek, potem rozpad na odłamki                |

Tempo ruchu to `clip.duration * speed / stride`, gdzie `stride` to `animation.clipStrideM[klip]` (droga stóp na cykl w metrach świata: Walk 1,41 / Jog 4,61 dla modelu Szturmowca, Strzelca, Snajpera i Tarczownika, 1,69 / 5,54 dla modelu Egzekutora, razy `modelScale`; test `enemyStride.test.ts` mierzy je w GLB), a bez wpisu `animation.strideM` (też faza chodu brył zastępczych)
(`strideM` = droga na cykl klipu chodu w metrach świata, u bossa 1,69 m × `modelScale`
1,5; `animation.jogFromSpeedFrac` zmienia próg chodu i biegu, boss ma 2 = zawsze chód,
bo `Jog_Fwd_Loop` ma ok. 5,5 m na cykl i przy tym tempie ślizgałby stopy). Klipy jednorazowe
mają `LoopOnce` i zatrzymują ostatnią pozę; cios dopasowuje czas do
`swingActiveS`, przygotowanie Tarczownika do `telegraphS`, reakcja na ogłuszenie
do `stunOnHeavyS`. Pozostałe klipy są zapętlone. Przenikanie ma
`tuning.enemies.animationFadeS` = 0,12 s oraz
`animationActionFadeS` = 0,04 s dla akcji jednorazowych; oba pola pojawiają się
w istniejącym panelu lil-gui.

Mixer dostaje przyrost interpolowanego `stateTimeS` snapshotów symulacji,
więc Skupienie spowalnia go, a hitstop i pauza zatrzymują. Zmiana stanu resetuje
bazę zegara. Widok nie używa czasu ściennego ani `frameDt`. Aktualizacja jest
odroczona do `Mesh.onBeforeRender`: tylko siatka dopuszczona do rysowania
uruchamia mixer, raz na render mimo wielu przebiegów postprocessu. Pozycje
kości i macierze skina są odświeżane przed rysowaniem. Konserwatywna sfera
skina obejmuje ruch kończyn; niewidoczny model nie nadrabia pominiętych klatek.

**Boss** (`kind: 'boss'`): w pościgu zegar stanu płynie (wcześniej `transition('chase')`
w każdym kroku zerował `stateTimeS`, więc mixer dostawał dt = 0 i boss „pływał”
w zastygłej pozie). Snapshot niesie `attack { kind, telegraphS, recoveryS }` bieżącego
wzorca; `boss.attackAnimations[kind]` (`clip`, `impact`, `end`, ułamki klipu) mapuje
go na animację: zapowiedź rozciąga odcinek [0, `impact`] na `telegraphS`, tak że poza
uderzenia przypada na chwilę skutku w symulacji (efekt i obrażenia), a wymach z regeneracją
([`impact`, `end`], `swingActiveS + recoveryS`) kontynuują tę samą akcję bez resetu.
`end = impact` zatrzymuje pozę (wezwanie i tarcza: miecz wzniesiony). Model `enemy_executor`
ma tylko klipy mieczowe, więc `slam` i `fan` używają `Sword_Attack` (uderzenie w
podłogę przy 0,36 i zamach poziomy przy 0,30), a `summon`/`shield` jego fazy wzniesienia
miecza (0,15). Pociski wachlarza wylatują z `boss.muzzle` (przed bossem, na wysokości
ostrza w zamachu), nie z klatki piersiowej. Do zmiany po dodaniu dedykowanych klipów
(strzał, wezwanie, tarcza) wystarczy edycja danych.

Recoil `rifle`, pulsowanie `visor` / `baton_tip`, widoczność `shield`, ostrze
Egzekutora i `boss.modelScale` nadal działają. W zapowiedzi wręcz pulsuje także
`visor` (Szturmowiec, Tarczownik) oraz `visor` i `chest_core` (Egzekutor, boss), więc
rozbłysk widać również wtedy, gdy broń zasłania tułów. Siatki z `mat_enemy_glow`,
ostrze Egzekutora i lasery celowania mają `userData.noOutline` (bez ciemnego konturu),
żeby z odległości czytały się jak źródła światła. Żadne klipy nie sterują AI,
hitboxami, czasem zadawania obrażeń ani rozpadem.

Strefy trafień humanoidów (`src/data/hitboxes/`) wypieka z modeli i klipów `tools/hitboxes/bake.mjs`
(po każdej zmianie GLB; `node tools/hitboxes/bake.mjs 0/4` … `3/4` w czterech procesach naraz).
Środek głowy to czaszka wspólnego manekina, więc grzebień, rogi lub rura nad głową nie przesuwają
strefy (`tests/unit/hitboxHead.test.ts`).

Testy: `enemyAnimation.test.ts` (wybór klipów), `enemySkeleton.test.ts`
(rzeczywiste GLB, skin, kości, wyposażenie, budżet, celowanie, 30 klonów,
przenikanie i czas świata), `enemyView.test.ts` (fallback i cache).

## Scena ai-test i weryfikacja

`?scene=ai-test&debug=1` zawiera arenę z osłonami `cover_low`, filarem `pillar`
i dwoma Szturmowcami oraz jednym Strzelcem. Konfiguracja sceny jest w `src/data/scenes/aiTest.json`,
walidowana zod. Gracz korzysta z `PlayerController` i `FpsCamera`, ma 100 HP,
hurtbox kapsuły oraz nietykalność po trafieniu z `tuning.damage.playerInvulnMs`.
Napis HTML pokazuje HP. Śmierć resetuje gracza i wrogów po 1 s symulacji;
reset zeruje także okno nietykalności. `dispose` usuwa napis i subskrypcje.

- `spawn <id> [n]`: wróg lub grupa 8 m przed graczem.
- `hit <dmg>`: obrażenia wszystkim wrogom, źródło gracz, tag `#debug`.
- `kill all`: zabija wszystkich przez `DamageSystem`.
- `god`: przełącza `damageTaken` ×0 przez modyfikator `Stats`; działa od razu.
- `reset`: reset sceny przez istniejący mechanizm debug.
- Query: `enemies` (żywi), `enemyStates` (id i stan żywych), `playerHp`.

W 30 sekund: otwórz scenę, pozwól wrogom podejść i odskocz podczas uniesienia
pałki. Oceń czytelność 0,4 s zapowiedzi, ruch wokół filara i okno po ciosie.
Włącz `god`, użyj `spawn assaulter 2`, następnie `hit 1000`; licznik ma spaść do 0.

`tests/unit/enemies.test.ts` korzysta z prawdziwego Rapiera w Node: dane, fabryka,
hurtbox głowy, pościg, czasy ataków, pudło po odejściu, hitstop, odrzut,
ogłuszenie, śmierć, separacja i deterministyczne omijanie ściany.
`aiTest.test.ts` sprawdza scenę, komendy, god, reset po śmierci i sprzątanie.
`enemyView.test.ts` sprawdza interpolację, animację, klonowanie i cache GLB.
`tests/e2e/aiTest.spec.ts` sprawdza ładowanie bez błędów konsoli oraz spawn/kill,
czekając na kroki symulacji przez `waitSimSteps` i `SIM_TIMEOUT`.

## Dodawanie wariantu i archetypu

Wariant istniejącego Szturmowca: dodaj JSON w `src/data/enemies/` z nowym `id`
i `kind: 'assaulter'`, pozostałymi polami, `body` i `animation`. Rejestr wykryje
plik automatycznie; `spawn <nowe-id>` działa bez zmiany kodu zachowania.

Nowy archetyp: rozszerz schemat o potrzebne pola opcjonalne, dodaj
implementację interfejsu `Enemy` i fabrykę dla nowego `kind` w `registry.ts`.
Może korzystać z `EnemyBody`, istniejącego managera i własnego widoku.
Dodaj dane, testy i scenę w zakresie zatwierdzonego zadania. Kontrakty nowych
zdarzeń zatwierdza Architekt w `docs/api.md` przed implementacją.

## Strzelec — F1 #09

`gunner` jest drugim archetypem w rejestrze. `src/data/enemies/gunner.json`
ustala 45 HP, prędkość ruchu 3,4 m/s, preferowany dystans 9 m z tolerancją
2 m (pasmo 7–11 m) i `maxRange` 22 m (Snajper 38 m; brak pola = górna granica pasma). Pola dystansowe są opcjonalne dla innych archetypów;
walidator wymaga ich i `body` dla `kind: 'gunner'`. Dane Szturmowca pozostają poprawne.
`maxHealth`, `moveSpeed` i obrażenia pocisku przechodzą przez `Stats`.

Cykl: `idle → reposition → aim → burst → cooldown → reposition`.
**Walka z dystansu.** Widząc cel nie dalej niż `maxRange`, Strzelec strzela z miejsca, nie podchodzi
do pasma. Bliżej niż dolna granica pasma najpierw odchodzi; strzela z bliska dopiero, gdy odwrót trwa
`tuning.enemies.closeShotAfterS` = 2,5 s (przyparty do ściany). Dalej niż `maxRange` podchodzi.
Czekając na token, stoi i co `strafeFlipS` = 1,4 s zmienia stronę kroku w bok (`strafeScale`), zamiast
krążyć po slotach dyrektora wokół gracza.
**Wychylenie.** Bez linii strzału (cel w `maxRange`, stan `reposition`, bez osłony i uniku) co `tacticRetryS`
szuka najbliższego punktu z linią strzału w promieniu `peekRadiusM` = 6 m (pierścienie 2/4/6 m,
16 kierunków od kierunku do celu; osiągalny prostą drogą, z podłożem) i idzie tam najwyżej
`coverTravelS`; manewr kończy się, gdy zobaczy cel. Bez takiego punktu podchodzi jak wcześniej
(na misji — trasą nawigacji). Na misjach z nawigacją (`routeToPlayer`) marsz do gracza trwa tylko,
gdy Strzelec nie walczy (brak celu w zasięgu i widoku) i nie wykonuje manewru osłony ani wychylenia;
dawny próg `conquest.detectRangeM` (10 m) dotyczy już tylko trybów areny.
Osłona po serii i po trafieniu: `docs/systems/difficulty.md`, punkt 2. Stronę i rozrzut wybiera wyłącznie własny strumień
strumień wroga (`fork('ai')`). Korzysta z `EnemyBody`, separacji sąsiadów oraz
istniejącej próby ściany `tuning.enemies.wallProbe`.

W paśmie z widocznym celem, obrócony do gracza (w obrębie jednego kroku obrotu) i — gdy scena ma
dyrektora — z tokenem `shot`, zatrzymuje się i emituje
`enemy_telegraph { id, kind: 'aim', durationS: 0.5 }`. Przez całe 0,5 s
celuje i obraca się do gracza, dopiero potem oddaje trzy strzały co 0,22 s
(z dokładnością do stałego kroku). Każdy strzał mierzy w aktualną pozycję celu
z rozrzutem ±2° (`spreadDeg` po skalowaniu trudnością) na osiach yaw i pitch (dwa losowania `float(−s, s)`: yaw, potem pitch).
Po serii odpoczywa `cooldownS` = 1,6 s (stan `cooldown`; Strzelec zamiast tego może pójść w osłonę, patrz `difficulty.md`).
Ogłuszenie przerywa zapowiedź lub serię; obsługa odrzutu, śmierci i usuwania
ciała jest taka jak u Szturmowca.

Przy `losRequired: true` raycast Rapiera sprawdza `CollisionGroup.World`
od ciała do wylotu i od wylotu do celu. Brak widoczności przerywa celowanie
lub serię i kieruje Strzelca do celu w stanie `reposition`. Odcinek do wylotu
zapobiega strzelaniu przez osłonę, w którą wszedł model karabinu.

Scena przekazuje wspólny `ProjectileSystem` w `EnemyDependencies.projectiles`
(wymagany przy tworzeniu Strzelca). Pocisk ma `team: 'enemy'`, właściciela
równego id Strzelca, tag `#gun`, prędkość **11 m/s**, obrażenia **12** i czas
życia 4 s. Po `reflect(id, playerId, 'player', dir)` może zranić Strzelca.
Wylot symulacji określa lokalny wektor `muzzle` w danych; nie zależy od renderu.

`EnemyView` ładuje i klonuje `enemy_gunner.glb`, stosuje `applyStyle` i zachowuje
czerwony fallback z karabinem i wizjerem. Model ze skinem używa klipów
`Pistol_*` i chodu opisanego wyżej; fallback nadal obraca ramiona proceduralnie.
Widoczny `visor` i `muzzle` pulsują. `shotTimeS` ponawia klip strzału i uruchamia
odrzut `rifle`, także po ostatnim strzale serii. Parametry recoil i pulsowania
pozostają w JSON, czasy przenikania w `tuning.enemies`.

`ai-test` ma jedną pulę pocisków i `ProjectileRenderer` z `InstancedMesh`.
Scena krokuje pociski po `world.step()`, render interpoluje pozycje i ustawia
orientację wzdłuż lotu. Pociski wrogów używają `enemy_projectile.glb`,
`enemyGlow` i skali 1,6; przy braku modelu pozostaje większa bryła zastępcza.
Reset czyści aktywne pociski, a dispose usuwa pulę i zasoby renderu.

Kontrola w 30 sekund: `?scene=ai-test&debug=1&seed=gunner`, `kill all`,
`spawn gunner 1`. Sprawdź pulsowanie wizjera przed serią, widoczność wolnych
pocisków i możliwość zejścia z toru lotu. Podejdź bliżej niż 7 m — wróg odchodzi;
odejdź na 15–20 m — strzela dalej z miejsca, bez podchodzenia. Osłoń się filarem — nie
strzela przez ścianę, tylko wychodzi w bok do linii strzału. Po serii chowa się za `cover_low`. `god` pozwala obserwować kolejne serie bez śmierci.

Testy Rapiera w `enemies.test.ts` obejmują dane obu archetypów, dystans,
zapowiedź, serię, LOS, prędkość i obrażenia pocisku, odbicie, deterministyczność
oraz przerwanie serii przez ogłuszenie. `aiTest.test.ts` sprawdza pociski sceny
i ich czyszczenie przy resecie, a `enemyView.test.ts` — osobny cache Strzelca,
celowanie, pulsowanie i odrzut. Playwright `aiTest.spec.ts` sprawdza
`spawn gunner 1` oraz utratę HP od pocisków z wyłączonym `god`, czekając
na kroki symulacji przez `waitSimSteps` i `SIM_TIMEOUT`.

### Strzelec przy osłonie

Gdy scena daje mapę osłon (`EnemyManagerOptions.cover`), Strzelec przykleja się do osłony i wychyla zza niej.
Mapa powstaje raz z bloków pokoju: osłona niska (wierzch 0,85–1,3 m, wychylenie górą i przy rogach) albo wysoka
(od 1,7 m, tylko rogi). Bloki przepuszczające pociski, szklane, pochylone, sufity i `crate_small` nie są osłoną.
Pokój bez punktów (np. `run19`) działa po staremu.

- **Kiedy.** Te same warunki i szansa `coverUse` co dotąd, a dodatkowo raz przy pierwszym zauważeniu gracza.
  Do punktu prowadzi tylko prosta droga całej sylwetki; bez takiego punktu działa dawne `findSpot`.
- **Cykl.** Dojście → ukrycie 0,6–1,4 s (przysiad za niską) → wychylenie `aim` z zapowiedzią i tokenem `shot`
  (nie krótsze niż `aimTelegraphS`) → seria `burst` przez co najmniej 0,9 s (łatwy: × `burstBreak`) → powrót `cooldown`.
  Następne wychylenie najwcześniej po `cooldownS` od serii. Trafienie skraca wychylenie.
- **Zmiana miejsca.** Po 3 wychyleniach, po 12 s, gdy gracz widzi go w ukryciu (0,35 s) albo dojście trwa ponad 4 s.
- **Przerwania.** Ogłuszenie, chwyt, unik przed doskokiem, marsz trybu, teleport kopii Iluzjonisty, `jammed`,
  brak celu i śmierć zwalniają punkt i token.
- **Hurtboxy.** W przysiadzie są ściśnięte pionowo od stóp do 0,62 wysokości; kapsuła ruchu zostaje.
- **Bez mapy osłon:** Bastion, Pająk, Łapacz, Znacznik, kopie, wrogowie stacjonarni, na podwoziu i szersi niż 0,35 m z wyjątkiem Granatnika.
  Środek punktu leży 0,35 + 0,10 = 0,45 m od ściany. Po odjęciu promienia Granatnika 0,36 m i odstępu kontrolera 0,02 m zostaje 0,07 m.
  Rapier sprawdza kapsułę z tym odstępem w ukryciu i przy każdym wychyleniu. Sąsiedni mebel może wykluczyć punkt lub stronę.

Dla zestawu `rifle` punkt `muzzle` mierzy się w pierwszej klatce `Rifle_Aim_Loop`,
z uwzględnieniem skali modelu (`node tools/enemies/measureMuzzles.mjs`, zapis z `--write`).
Współrzędne zaokrągla się do 0,01 m. Początek strzału jest najwyżej 0,95 m przed
osią ciała (`+Z`). Przy korzystaniu z mapy osłon wylot jest co najmniej 1,36 m
nad stopami, przy niskiej osłonie do 1,30 m. `Gunner.hasLos` sprawdza odcinki od
osi ciała na wysokości wylotu do `muzzle` i dalej do celu. Blokada namierzonego
strzału może podtrzymać strzał mimo utraty widoczności. Artyleria korzysta
z osobnych zasad. Moździerzysty zachowuje punkt przy rurze na plecach, ponieważ
węzeł modelu należy do dalmierza. Minerka zachowuje dane, ponieważ stawia minę
na podłożu przed stopami według `mines.placeAheadM`.

Kontrola w 30 sekund: `?scene=ai-test&debug=1&seed=gunner`, `kill all`, `spawn gunner 2`; Strzelcy chowają się za
`cover_low`. Testy: `tests/unit/gunnerCover.test.ts`, `tests/unit/cover*.test.ts`.

Przysiad widać na modelu (`cover/coverPose.ts`): biodra schodzą, stopy zostają na
ziemi, wróg klęka, a lufa wystaje tuż nad niską osłoną. Kąty są w
`tuning.enemies.cover` (`pose*`). `coverPose.test.ts` pilnuje na każdym modelu Strzelca,
żeby czubek głowy zgadzał się z wysokością obniżonych hurtboxów.

## Dyrektor wrogów — F2-12

`EnemyDirector` (`src/enemies/director.ts`) koordynuje grupę, żeby walka z wieloma
wrogami była czytelna: naraz atakuje tylko kilku, reszta otacza gracza i czeka.
Tworzy go `EnemyManager`, gdy scena poda dane `director`
(`new EnemyManager(ctx, deps, { director })`). Manager wstrzykuje go wrogom
w `EnemyDependencies.director` i woła `director.step(dt)` po krokach wszystkich
wrogów. Bez danych `director` wrogowie zachowują się dokładnie jak w F1.

**Tokeny.** `attackTokens` ogranicza jednoczesne ataki wręcz, `shotTokens` —
jednoczesne celowanie i serie. Wróg, który chce zacząć atak, woła
`requestToken(id, kind)` w każdym kroku. Czekający stoją w kolejce FIFO:
zwolniony token dostaje najdłużej czekający, więc przy `shotTokens: 1` Strzelcy
strzelają na zmianę (ostrzał zaporowy). Zgłoszenie, którego wróg nie ponowił
w kroku, wypada z kolejki. `dt = 0` (hitstop) niczego nie przedawnia. Token
wraca do puli przy `releaseToken`, a sam dyrektor zwalnia go przy `enemy_killed`,
`entity_despawned`, `enemy_stunned` i `status_applied` ze statusem `stunned`.
Bezpiecznik `maxHoldS` odbiera token trzymany zbyt długo.

**Sloty flankowania.** Dwie pule kątów wokół gracza (`slots.melee`, `slots.shot`:
`count`, `offsetDeg` od osi +Z). Kąt przydziela dyrektor, promień podaje wróg:
`slot(id, kind, radiusM)` zwraca punkt na okręgu wokół aktualnej pozycji celu. Kąt slotu `i` to
`offsetDeg + 360 × i / count` stopni od osi +Z, punkt = `cel + (sin kąta, cos kąta) × radiusM` (y celu).
Zasłonięcie sprawdza promień od `cel + (0, probeHeightM, 0)` do punktu slotu (grupy Enemy i World).
Zmiana promienia zapytania zwalnia dotychczasowy slot; koszt dopasowania to kwadrat odległości XZ wroga
od punktu slotu (zaokrąglony do 1e-6), remisy rozstrzyga niższe id wroga, potem niższy indeks slotu.
Pierwszy przydział to najbliższy wolny slot; remis rozstrzyga niższy indeks.
Co `reassignS` przydział liczony jest od nowa zachłannie (pary wróg–slot od
najbliższej), żeby wrogowie nie przebiegali przez gracza, gdy ten zmieni stronę.
Slot zasłonięty przez świat (promień od gracza na wysokości `probeHeightM` nad
jego pozycją, grupa `World`) jest pomijany. Przy braku wolnego slotu `slot`
zwraca `null`. Slot, o który wróg nie zapytał w kroku, zostaje zwolniony.

**Szturmowiec.** W pościgu prosi o token, gdy jest bliżej niż
`flankDistanceM + attackRange` (lub już go ma). Z tokenem naciera i atakuje jak
w F1. Bez tokenu idzie do slotu na promieniu `flankDistanceM` (dane, 4 m), twarzą
do gracza; bez slotu zatrzymuje się na tym promieniu na linii do gracza. Token
trzymają tylko zapowiedź i wymach. Wejście w regenerację, ogłuszenie, śmierć
albo utrata celu go oddaje. `flankDistanceM` musi być większy niż `attackRange`. Punkt flanki podąża za
graczem (przybycie liczone względem bieżącego punktu); marsz do celu trybu
przerywa manewr osłony Strzelca.

**Strzelec.** Prosi o token strzału dopiero, gdy widzi cel w `maxRange` i jest
do niego obrócony. Bez tokenu może przejść na flankę przez slot `shot`.
Bez widoczności wychyla się albo podchodzi (sekcja Strzelec).
Token trzymają celowanie i seria. Przejście w `cooldown`, utrata widoczności,
ogłuszenie albo śmierć go oddaje.

Dane: blok `director` w pliku pokoju (`RoomDefinition.director`, opcjonalny) lub sceny, m.in. w `src/data/scenes/aiTest.json` (2 tokeny wręcz, 1 strzału)
i `arena.json` (3 i 2 — arena zostaje wymagająca; fale F2 dostroi zadanie 17).
Zapytania debug: `director` w ai-test i `enemyDirector` w arenie zwracają
`snapshot()` (tokeny, kolejki, sloty).

Kontrola w 30 sekund: `?scene=ai-test&debug=1`, `god`, `spawn assaulter 6`, komenda `director` (kto ma tokeny, kto czeka, sloty).
Naraz zapowiada cios najwyżej dwóch Szturmowców, reszta stoi w kręgu ok. 4 m
i przesuwa się za graczem. `kill all`, `spawn gunner 3`: Strzelcy rozstawiają
się wokół i strzelają seriami po kolei, nie razem. Ocena feel: czy krąg nie
wygląda sztywno i czy przerwy między atakami nie są za długie.

Testy: `tests/unit/director.test.ts` (logika tokenów i slotów bez fizyki oraz
Szturmowcy i Strzelcy w prawdziwym Rapierze: limit ataków, rotacja tokenów,
krążenie na `flankDistanceM`, naprzemienne serie, zwolnienie przy ogłuszeniu
i śmierci, walidacja danych) i `aiTest.test.ts` (dyrektor z danych sceny).

**Statusy (F2-02).** `EnemyDependencies.statuses` (z `StatusSystem` sceny):
status `stunned` przełącza wroga w stan `stunned` na czas trwania statusu
(emisja `enemy_stunned`, zwolnienie tokenu dyrektora). Szczegóły: `docs/systems/status.md`.

## Taktyka oddziału

Przed nawigacją dyrektor rozdziela role wśród co najmniej trzech aktywnych strzelców i szturmowców.
Potrzebuje kontaktu wzrokowego i strzelca do prowadzenia ognia. Sama grupa wręcz zachowuje sloty do czasu wypierania.
Bossowie, kopie, niezaalarmowane straże i wrogowie w marszu do celu misji pozostają poza przydziałem.
Przydział trwa 6–9 s. Śmierć, ogłuszenie i utrata widoczności przerywają go. Strumień `fork('squad')` jest niezależny od losowania tokenów.

- `suppress` podchodzi między seriami na skuteczny dystans (`preferredRange + rangeTolerance`) i tam utrzymuje linię ognia lub osłonę. Przerwa między seriami wynosi 75%, rozrzut 140%. Budżet tokenów i długość celowania pozostają bez zmian.
- `flank` przypada najwyżej jednej osobie, od sześciu walczących dwóm. Poprzedni flankujący pomija kolejne rozdanie.
  Punkt boczny leży w połowie zakresu 60–120° od prowadzącego ogień względem gracza. Strzelec używa preferowanego dystansu,
  szturmowiec promienia obejścia. Trasa idzie po łuku: cel wyprzedza flankującego najwyżej o `flankLeadDeg` (45°) wokół gracza,
  dzięki czemu nikt nie przechodzi mu przed twarzą. Strzelec, który widzi gracza, przystaje w drodze na serię: idzie co najmniej
  `flankMarchS` (1,6 s, nie krócej niż własna przerwa), a na strzał czeka najwyżej `flankHaltS` (1,2 s).
  Strzelca siedzącego za osłoną obejście pomija, wyciąga go dopiero wypieranie. Cel trafia do wspólnego wsadu nawigacji. W scenach bez grafu lokalna trasa sprawdza podłoże i przejazd kapsuły obok mebla.
- `hold` zachowuje normalny rytm ataku. Szturmowcy podczas wypierania dostają rozdzielone dojścia także bez partnera w zapowiedzi.

**Wypieranie.** Pobyt w promieniu 3 m powyżej progu trudności uruchamia `flush` na 6 s, potem co najmniej 10 s przerwy.
Potrzebny jest choć jeden pomiar wzrokowy podczas postoju. Hałas, przewidywanie trasy i ponowne namierzenie po czasie nie aktualizują tego pomiaru.
Oddział od razu ponawia przydział flanki. Granatnik i Moździerzowiec dzielą jedną próbę rzutu, rezerwowaną po zgodzie bramki i przyznaniu tokenu.
Cel z ostatniego pomiaru zostaje zamrożony na początku pełnej zapowiedzi, bez wyprzedzania. Nadal obowiązują tor lotu, rozrzut granatu i znacznik ładunku.
Przerwanie próby zużywa przydział. Bez obu archetypów nie powstaje żaden ładunek.

**Morale.** Dowódcą jest elita albo wsparcie. Śmierć dowódcy lub przekroczenie progu połowy strat w ruchomym oknie 8 s
powoduje u zdyscyplinowanych 2,5 s odwrotu do dalszej osłony lub 0,8 s wahania przed kolejnym atakiem wręcz.
Strzelec, który ma już osłonę, zostaje w niej. Odwrót kończy się po dobiegnięciu, a następny jest możliwy po `regroupRestS` (12 s).
Za osłoną walczy dalej także wtedy, gdy zna tylko zapamiętaną pozycję gracza.
Bez dalszego punktu strzelec przeczekuje reakcję. Agresywny po śmierci sojusznika w promieniu 10 m przez 4 s porusza się 15% szybciej.
Efekt odnawia się bez kumulacji. Bojaźliwy poniżej 30% zdrowia raz wycofuje się do żywego Sanitariusza lub za osłonę na maksymalnie 4 s.
Maszyny nie reagują. Czasy odwrotu i wahania zależą od [trudności](difficulty.md). Po czasie walka wraca nawet bez dojścia.

### Próby po 30 sekund

Otwórz `?scene=ai-test&debug=1&difficulty=nightmare&seed=b1`, włącz `god`. Komenda `ai roles` pokazuje czas wypierania, przydział, temperament i `shaken`.

1. Sprawdź `ai roles` w początkowej trójce. Dodaj `spawn gunner 3` i po następnym rozdaniu sprawdź oba boki. `knock` przerywa role.
2. Po resecie włącz `god`, obróć się poza filar, wpisz `spawn grenadier`, stój 5 s i sprawdź `ai roles`. Obserwuj rozdzielenie szturmowców i krąg granatu. Dla `spawn mortarman` odsuń się na co najmniej 13 m przed postojem.
3. Na poziomie normalnym po `kill all` wpisz `spawn heavyGunner`, `spawn shotgunner`, `spawn warden`, `hit 46`. Wsparcie ginie, ciężki strzelec reaguje odwrotem, agresywny przyspiesza. Osobno po `kill all` sprawdź `spawn pistolero`, `spawn helixMedic`, `hit 22`. Powtórz bez Sanitariusza.

## Snajper i Dron — F2-13

**Snajper** (`sniper.json`, `kind: 'sniper'`) to archetyp Strzelca z innymi
danymi — ta sama klasa `Gunner`, model i animacja. Trzyma dystans 16 m ± 3,5
(z bliska odchodzi), celuje 1,6 s z widoczną linią lasera, przez ostatnie
`aimLockS` = 0,35 s cel jest zamrożony (laser grubieje ×`laserLockScale`), potem
oddaje jeden strzał 30 obrażeń z tagami `projectileTags: ['#gun', '#heavy']`:
blok ostrzem go nie osłabia, trzeba zejść z linii po zamrożeniu albo sparować.
Nowe opcjonalne pola Strzelca: `aimLockS` (krótszy niż `aimTelegraphS`),
`laserSight`, `projectileTags` (domyślnie `['#gun']`), w `animation`:
`laserRadiusM`, `laserLockScale`. Snapshot ma `aim` (punkt celowania)
w stanach `aim` i `burst`; bez `aimLockS` cel jest śledzony do końca serii
jak w F1. Po zamrożeniu Snajper patrzy w zamrożony punkt i nie przerywa strzału, nawet gdy straci
widoczność celu. Laser rysuje `EnemyView` w przestrzeni lokalnej widoku: od `muzzle`
z danych do `aim`, tylko w stanie `aim`.

**Dron** (`drone.json`, `kind: 'drone'`, klasa `Drone`) lata bez character
controllera: kinematyczne ciało z sensorem-kulą (hurtbox `radiusM`,
`hurtboxMultiplier`) na stałej wysokości `hoverHeightM` nad punktem spawnu.
W `reposition` i `cooldown` krąży wokół celu w odległości `preferredRange`
z prędkością kątową `orbitSpeedDegS` (kierunek z `Rng`), w `aim`/`burst` wisi
w miejscu. Strzela seriami jak Strzelec (pola `gunnerFields`, token `shot`
dyrektora, widoczność promieniem do celu). Każdy ruch to `world.castShape`
kuli po grupie `World` z odstępem `skinM`. Dron ślizga się wzdłuż ściany
i odwraca kierunek krążenia, gdy ruch stanął. Odwrócenie blokuje kolejne na
`cornerEscape.orbitReverseLockS` (0,25 s). Po kontakcie ze ścianą dron mierzy
przesunięcie w poziomie w oknie `stuckWindowS` (0,4 s). Utknięcie to przesunięcie
poniżej `stuckDistanceM` (0,2 m) lub przekroczenie `maxOrbitReversals` (1) w oknie.
Dron sprawdza `sampleCount` (24) równomiernie rozłożone punkty orbity z przesunięciem
kątowym z własnego `Rng`. Sprawdza drogę kulą o promieniu `radiusM` z zapasem
`skinM / 2` i leci do najbliższego dostępnego punktu bez odwracania orbity.
Zapamiętuje punkt do dotarcia, również podczas celowania i strzału. Gdy nie znajdzie
przejezdnej drogi, wraca do zwykłego krążenia i ponawia wybór po kolejnym wykryciu
utknięcia. Odrzut działa w 3D
z tłumieniem `knockbackDamping`; po nim dron wraca na wysokość lotu. Ciężki
cios, duży odrzut i status `stunned` ogłuszają go (przechył, wolne wirniki,
brak strzałów). Pozycja snapshotów to środek drona. Widok `DroneView`
(prymitywy: korpus, oko `enemyGlow`, cztery wirniki; liczby w `drone`
w danych). Sceny tworzą widoki przez `createEnemyView` (`src/enemies/views.ts`).

Kontrola w 30 sekund: `?scene=ai-test&debug=1`, `god`, `kill all`,
`spawn sniper 1` — laser przez 1,6 s, na końcu grubieje; odskocz po
zgrubieniu: strzał chybia. `spawn drone 3` — drony krążą nad graczem,
omijają filar i ściany, strzelają seriami na zmianę. Ocena feel: czy zgrubienie
lasera wystarcza jako sygnał uniku i czy drony nie są za trudne do trafienia
ostrzem (wiszą na 2,6 m).

Sprawdzenie narożnika w tej scenie. Włącz `god` i użyj `kill all`. Stań
około 9 m od narożnika areny, patrząc po przekątnej w jego stronę. Użyj
`spawn drone 1`, podejdź w stronę narożnika i obserwuj, czy dron po kontakcie
z obiema ścianami odleci w głąb areny.

Testy: `tests/unit/sniperDrone.test.ts` — dane, telegraf i śledzenie lasera,
blokada celu (unik po zamrożeniu), ciężki strzał i ucieczka Snajpera; lot
drona na wysokości i krążenie, brak wejścia w ścianę z odwróceniem kierunku,
ślizg wzdłuż pojedynczej ściany, wyjście z narożnika dwóch ścian w 3 s,
serie, ogłuszenie ciosem i statusem, śmierć i sprzątanie, deterministyczność;
`DroneView`, laser w `EnemyView`, `createEnemyView`.

## Tarczownik i Egzekutor — F2-14

Oba archetypy używają `Assaulter`, wspólnego ciała, odrzutu, maszyny stanów
i tokenu `melee` dyrektora. Opcjonalne bloki danych `shield`, `parry` oraz
`attackTags` rozszerzają zachowanie; bez nich Szturmowiec działa jak dotąd.

**Tarczownik** (`shielder.json`, `kind: 'shielder'`): 90 HP, ruch 3 m/s,
cios 12 obrażeń. Podniesiona tarcza blokuje tagi `#gun` i `#melee` w łuku
120° przed wrogiem. Obrona porównuje `-DamageInfo.dir` z kierunkiem patrzenia;
trafienia z tyłu i z boku poza łukiem oraz bez `dir` przechodzą normalnie.
`#heavy` z przodu przechodzi, opuszcza tarczę na `shield.downS` = 3 s
i uruchamia istniejące ogłuszenie ciężkim ciosem. Odliczanie biegnie tylko
w czasie symulacji. Ogłuszenie (stan lub status) i `StatusQuery.has(id,
'overload')` wyłączają tarczę; po ich zakończeniu wraca, jeśli minęło `downS`.
W snapshotach `shieldUp` określa widoczność tarczy.

**Egzekutor** (`executor.json`, `kind: 'executor'`): 220 HP, odporność
na odrzut 0,6, cios 28 obrażeń z `attackTags: ['#melee', '#heavy']`.
Zapowiedź trwa 0,7 s i emituje `enemy_telegraph.kind: 'heavy'`. Paruje lekki
`#melee` raz na `parry.cooldownS` = 2,5 s w stanie `idle` lub `chase`,
jeśli nie jest ogłuszony. Kolejne cięcia w odnowieniu, ciężkie ciosy
i strzały trafiają normalnie. Gdy gracz jest w zasięgu 1,8 m, sparowanie
od razu rozpoczyna zapowiedź kontry skierowanej do gracza. Kontra prosi
o ten sam token `melee` co zwykły atak; brak tokenu pozwala tylko sparować.
Podczas zapowiedzi, wymachu, regeneracji i ogłuszenia Egzekutor nie paruje.

Obie obrony korzystają z `DamageTargetOptions.guard` (kontrakt F2-14); kolejność: tag `#execute` zawsze
przechodzi (Wykończenie), potem tarcza (Tarczownik), potem parowanie (Egzekutor):
blok zwraca 0, nie emituje `damage_dealt`, emituje za to
`melee_blocked { defender, attacker, amount }` z pierwotną kwotą trafienia.
Statusy są nakładane tylko przez zwykłą ścieżkę obrażeń; przeciążenie z mocy
z tagiem `#power` przechodzi przez tarczę.

**Widok:** Tarczownik używa `enemy_shielder`, Egzekutor `enemy_executor`.
Wbudowany węzeł `shield` jest widoczny wg `shieldUp` i **trzymany w lewej ręce**:
`HeldShield` (`src/enemies/heldShield.ts`) wg `animation.shieldHold`
(`bone`, `position` i `rotationDeg` w układzie wroga w pozie `Idle_Loop`,
`rotationFollow`) ustawia go przed lewą połową tułowia (przy przedramieniu
`DEF-forearmL`) i co klatkę, po aktualizacji szkieletu, przenosi środek tarczy
za kością. Ułamek `rotationFollow` obrotu kości przenosi się na tarczę
(1 = sztywne przypięcie; 0,15 — tarcza nie koziołkuje, gdy klipy `Punch_*`
unoszą przedramię). Wcześniejsze przypięcie do kręgosłupa trzymało tarczę 0,6 m
przed postacią, w powietrzu. Pozycja tarczy to wyłącznie prezentacja:
blok z przodu (łuk 120°) liczy `Assaulter`. Gdy model go nie zawiera, pozostaje zastępcza tarcza pod `root`, o wymiarach
`animation.shieldSizeM`. Egzekutor dostaje ostrze `enemyGlow` w `hand_R`,
o rozmiarze `animation.bladeSizeM`, także w GLB. Geometrie dodatków tworzonych
w kodzie są zwalniane z widokiem; geometrie GLB pozostają w cache.

**Kontrola w 30 sekund:** `?scene=ai-test&debug=1`, `god`, `kill all`,
`spawn shielder 1`: strzel lub tnij z przodu, potem zajdź z boku; ciężki
cios powinien odsłonić wroga na 3 s. Sprawdź przeciążenie mocą z tagiem
`#power`. Następnie `kill all`, `spawn executor 1`: lekkie cięcie wywołuje
parowanie i długą zapowiedź ciężkiej kontry; odskocz, potem wykorzystaj
odnowienie parowania. Ciężki cios przerywa kontrę. Ocena feel: czy tarcza
czytelnie znika po wytrąceniu i czy 0,7 s wystarcza na rozpoznanie kontry.

Testy: `tests/unit/shielderExecutor.test.ts` — prawdziwy Rapier, walidacja
i rejestr, przedni łuk i jego granica, flankowanie, ciężki cios, powrót
tarczy, hitstop, przeciążenie i ogłuszenie, brak kierunku, parowanie,
ciężka kontra, odnowienie i token dyrektora; widok fallback i GLB, materiały,
proporcje oraz zwalnianie geometrii. `damage.test.ts` sprawdza kontrakt `guard`.

# Boss — F3-16

`Boss` (`src/enemies/boss.ts`, `kind: 'boss'`) korzysta z `EnemyBody`, `Stats`,
`DamageSystem` oraz wspólnego `ProjectileSystem`. Nie wymaga dyrektora ani budżetu
zagrożenia. Dane `securityChief.json` waliduje blok `enemySchema.boss`:
`name`, `modelScale`, `muzzle`, `phases: [{ hpThreshold, patterns }]`.
Progi oznaczają początek fazy jako ułamek maksymalnego HP; zaczynają się od 1,
muszą ściśle maleć i być dodatnie. Każda faza wymaga co najmniej jednego wzorca.

Dyrektor Ochrony Kurogane Arms ma 900 HP i fazy przy 100%, 65%, 30%.
Obrażenia po modyfikatorach są ucinane na kolejnym progu przez lokalną odmianę
`Health.apply`; niewykorzystana część ciosu przepada. Przejście przerywa zapowiedź
i daje `tuning.enemies.phaseShiftS` nietykalności (domyślnie 1 s, panel debug).
Czas stoi przy `dt = 0`. `boss_spawned { id, name, maxHealth, phaseThresholds }` niesie id, polską nazwę, maksimum HP i progi faz
od drugiej (`hpThreshold` faz 2..n);
`boss_phase { id, phase, phases }` ma fazy numerowane od 1 i pojawia się tylko przy zmianie (dwa razy
w zwykłej walce); `boss_shield { id, current, max }` przy każdej zmianie tarczy. Zmiana fazy
następuje po `damage_dealt`, gdy HP ≤ próg następnej fazy; w nietykalności boss ma stan `recovery`. `health_changed` i śmierć korzystają ze standardowego systemu.

Maszyna: `idle/chase → telegraph → swing → recovery → cooldown → idle`.
Boss podchodzi do `attackRange` (5 m), po czym losuje jeden wzorzec równomiernie (`Rng.pick`) przez
`ctx.rng.fork('ai')` (manager dostarcza strumień konkretnego spawnu). Przed zapowiedzią ustawia
bazowe `damage` w Stats na `damage` wzorca; skutek wzorca następuje przy wejściu w `swing`, po
`swingActiveS` (0,12 s) przychodzi `recovery` (`recoveryS` wzorca), `cooldown` (`cooldownS` wzorca) i `idle`.
W czasie zapowiedzi stoi, a trafienie następuje dopiero po `telegraphS` wzorca.
Status ogłuszenia przerywa zapowiedź; po zakończeniu boss rozpoczyna nowy atak.

- `slam`: `enemy_telegraph.kind: 'slam'`, po zapowiedzi pojedyncze obrażenia
  `#melee`, `#heavy`, jeżeli aktualny środek gracza leży w sferze `radiusM`
  wokół stóp bossa. Dash korzysta z nietykalności celu w `DamageSystem`;
  wyjście z promienia w czasie zapowiedzi unika ciosu.
- `fan`: `enemy_telegraph.kind: 'aim'`, po zapowiedzi symetryczny wachlarz
  `projectileCount` pocisków w `spreadDeg` stopniach, z wylotu `muzzle`
  w kierunku aktualnej pozycji gracza. Prędkość, obrażenia, czas życia i czasy
  wzorca są w JSON. Pociski mają `#gun`, przechodzą przez standardowy interceptor
  ostrza i dają się parować oraz odbijać w bossa. Kolejne fazy zwiększają wachlarz
  z 5 do 7 i 9 pocisków; ostatnia przyspiesza i wzmacnia uderzenie obszarowe.

Widok: istniejący `EnemyView` i `enemy_executor.glb` w skali 1,5; geometria
hurtboxów jest odpowiednio powiększona w danych. Fallback powstaje z tej geometrii.
Po wczytaniu modelu widok dokłada bossowi (`definition.boss`) koronę: świecący
pierścień z ciemnym wewnętrznym okręgiem i siedmioma kolcami za głową oraz pelerynę
z dwóch ciemnych płyt z czerwoną lamówką; części wiszą na kości `DEF-spine003`
(ruszają się z klipami, bez wpływu na hitboxy). Tarcza bossa (`shield`, wymiary
`shieldSizeM`) jest energetyczna: półprzezroczysta czerwień bez zapisu głębi
w świecącej ramie z dwoma pasami skanu.
Zapowiedź pokazuje istniejące uniesienie ramienia i puls ostrza.

Ręczny podgląd: `?scene=boss-test&seed=f3-16` — pusta arena, gracz i jeden boss.
`god` pozwala obserwować wzorce; `boss phase 2` / `boss phase 3` ustawia HP na próg
i uruchamia przejście; `hit 9999` / `kill all` przechodzi najwyżej jeden próg,
po czym trzeba odczekać nietykalność. `spawn securityChief` działa także w
`ai-test`. `query('bosses')` zwraca `{ id, phase, hp }[]` do testów.
Przy ocenie feel sprawdzić czytelność uniesienia ostrza, czas na dash i gęstość
wachlarzy.

## Boss: wezwanie i tarcza łamana — F3-17

Fazy przypisują wzorce w danych: faza 1 `slam` + `fan`, faza 2 dodaje `summon`,
faza 3 dodaje `summon` i `shield`. Schemat wymaga, żeby każda faza miała co najmniej
jeden wzorzec zadający obrażenia (`slam` lub `fan`). Losowanie z `Rng` spawnu wybiera
tylko spośród wzorców dostępnych w danej chwili (`summon` — przy wolnym miejscu i
dostępnym spawnerze, `shield` — gdy tarczy nie ma i nie trwa okno obrażeń). Wzorce
zaczynają się, tak jak pozostałe, gdy gracz jest w `attackRange`.

- `summon` (`enemyId`, `count`, `maxMinions`, `placement`, `radiusM`): telegraf
  `enemy_telegraph.kind: 'summon'`, po nim `EnemyManager.spawn(enemyId, …)` (przez
  `EnemyDependencies.spawnEnemy`). Liczba nowych sług to `min(count, maxMinions −
żywi)`; martwi i usunięci nie liczą się do limitu. `placement: 'spawnPoints'` losuje
  różne punkty spawnu pokoju (`EnemyManagerOptions.spawnPoints`; bez nich albo przy
  `'around'` — pierścień o promieniu `radiusM` wokół bossa, losowy kąt startowy).
  Bez spawnera (np. testy bez managera) wzorzec jest pomijany. Sługi giną razem z
  bossem: w chwili jego śmierci dostają śmiertelne obrażenia (`source: null`, tag
  `#boss_death`), więc rozpadają się standardowym efektem śmierci i nie dają zasług graczowi.
- `shield` (`durability`, `durationS`, `stunS`, `vulnerableS`, `vulnerableMult`):
  telegraf `kind: 'shield'`, po nim tarcza jest aktywna (`current.shieldUp`, widoczna
  płyta w `EnemyView` — zastępcza, bez kierunku). Boss nie przerywa wzorców: dalej
  atakuje (wachlarz można więc odbić). `DamageTargetOptions.guard` zeruje wszystkie
  obrażenia (nawet z progiem fazy). Wytrzymałość maleje o kwotę obrażeń z tagiem `#power`
  oraz o kwotę trafienia pocisku bossa odbitego (parowanie ostrzem, Bariera); pocisk
  gracza z `#gun` jej nie rusza. Obrażenia z tagiem `#debug` (`hit`, `kill all`)
  przechodzą przez tarczę, żeby dało się przejść progi faz. Niezłamana tarcza opada po
  `durationS`; zmiana fazy zdejmuje tarczę, ogłuszenie i okno.
  **Złamanie** przerywa atak, ogłusza bossa na `stunS` (stan `stunned`, zdarzenie
  `enemy_stunned`) i otwiera okno `vulnerableS` (liczone od złamania), w którym
  `damageTaken` ma mnożnik `vulnerableMult` (modyfikator o źródle `boss:vulnerable`).
  Feel: `tuning.enemies.shieldBreakHitstopMs`, `shieldBreakShake`, `shieldBreakShakeS`
  (zdarzenia `hitstop` i `camera_shake`). Nowych zdarzeń nie dodano.

Debug: `boss pattern summon|shield` (boss-test, ai-test, room-test, `?scene=run`)
natychmiast zaczyna wzorzec (telegraf, potem skutek); zadziała też na wzorzec z innej
fazy, jeśli bieżąca go nie ma. `boss phase <n>` jak dotąd. Liczby balansu (tarcza 120,
2 Tarczowników, limit 3, ogłuszenie 2,5 s, okno 5 s ×1,5) są w `securityChief.json` —
do strojenia po playteście. Testy: `boss.test.ts` (część F3-17), `bossRoom.test.ts`.

Testy `boss.test.ts` i `bossTest.test.ts`: schemat i rejestr, progi po
modyfikatorach, nietykalność, kolejność zdarzeń, trafienie w promieniu, przerwanie
ataku, rzeczywiste parowanie i odbicie pocisku przez `PlasmaBlade`, deterministyczne
losowanie, scena i komendy, reset oraz sprzątanie. Kryteria F3-16 nie wymagają e2e.

Fale areny F2 i raport jej balansu nadal obejmują zwykłych wrogów. Test kompletności
fal wymaga archetypów z `kind !== 'boss'`; `runBalance` stosuje ten sam filtr.
TTK z fazami obu bossów podaje osobna tabela w `docs/balance.md`.

## Dyrektor Systemów Orbis Grid

W `?scene=boss-test&boss=orbisDirector&debug=1` Dyrektor ma 720 HP, rig Snajpera
w skali 1,2 i czerwone akcenty na monoklu i pancerzu. Dane ataków i progi HP
pochodzą z `orbisDirector.json`. Na obu progach cios zatrzymuje się dokładnie na
progu, zapowiedź znika i przez `tuning.enemies.phaseShiftS` działa osłona fazowa.

| Faza | Początkowe HP | Co zapowiada Dyrektor                                       | Odpowiedź gracza                                                    |
| ---- | ------------- | ----------------------------------------------------------- | ------------------------------------------------------------------- |
| I    | 100%          | Trzy pociski albo wezwanie dwóch dronów, do trzech żywych   | Blok ostrzem tuż przed trafieniem środkowego pocisku                |
| II   | 65%           | Dochodzą niska linia na wysokości 0,35 m i zakłócenie sieci | Przeskocz linię lub zejdź w bok. Opuść czerwony krąg przed impulsem |
| III  | 30%           | Pięć pocisków, wysoka linia na 1,48 m, drony i zakłócenie   | Prześlizgnij się pod linią i wykorzystaj pauzę po salwie            |

Laser zamraża odcinek przechodzący przez pozycję gracza na początku zapowiedzi.
Trafia raz na jej końcu, według aktualnej pozycji i wysokości kapsuły. Przy
zakłóceniu czerwony krąg wyznacza obszar impulsu, a romb wskazuje przyszłe
położenie bossa. Trafiony gracz otrzymuje `jammed` na 2,2 s. Opuszczenie kręgu
pozwala zachować moce, a Dyrektor przeskakuje na wskazany znacznik.

Trafienie Dyrektora jego własnym odbitym pociskiem przerywa zapowiedź. Przez
2 s można podejść i zadać ×1,5 obrażeń. Czas i mnożnik są w panelu strojenia
pod `enemies.reflectCounterS` i `enemies.reflectCounterMult`.
Okno otwiera się dopiero po faktycznym przyjęciu obrażeń z odbitego pocisku (po
tarczy i obcięciu do progu fazy). Sam odbity pocisk nie dostaje mnożnika, a
trafienie na progu fazy lub zabicie nie otwiera kontry. Ogłuszenie kończy się
razem z oknem.

Zakłócenie wybiera znacznik teleportu najdalszy od gracza i nie bliżej niż suma
promieni kapsuł. Bez znaczników (`spawnPoints`) wzorzec `gridHack` jest pomijany.
Podpowiedzi i znaczniki pól (`BossFieldView`) rysuje na razie tylko `BossTest`,
bo boss nie jest jeszcze w generatorze sektorów. Przed podpięciem do pokoi
trzeba je przenieść do wspólnej oprawy bossa.

Do próby w 30 s służą `boss phase 2` lub `boss phase 3`, a po zgaśnięciu
osłony `boss pattern laser`, `boss pattern gridHack` i `boss pattern fan`.
Porównaj skok z fazy II ze ślizgiem z fazy III. Przy impulsie spróbuj użyć
Bariery (E) przed wygaśnięciem zagłuszenia i po nim. Przy salwie rozpocznij
blok PPM tuż przed kontaktem, a po odbiciu sprawdź, ile czasu zostaje na
podejście i cięcie LPM. `boss ttk` pokazuje pomiar dla wybranego bossa.

## Osobne modele wrogów (B-Z9)

Wrogowie o podobnym zachowaniu mają własne, wyraźnie różne sylwetki (rozpoznanie z 20 m). Humanoidy to ten sam manekin CC0, szkielet i klipy co baza (`tools/blender/enemies_v2.py`, wołane z `build_enemy_cc0`); Haker to kadłub bez szkieletu.

| Wróg           | Model                  | Baza        | Sylwetka                                                                                                                      |
| -------------- | ---------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Łowca          | `enemy_hunter`         | Szturmowiec | smukły, dziób i wąski wizjer, antenka-tracker, kolce barków, pazury na przedramionach, peleryna z trzema ogonami              |
| Rozstrojony    | `enemy_rozstrojony`    | Szturmowiec | asymetria: pęknięty hełm z białą półmaską, pęk kabli nad głową, jeden duży naramiennik, zerwany drugi bark, krzywy akumulator |
| Haker          | `enemy_hacker`         | Dron        | płaski spodek, talerz nadajnika pod spodem, trzy anteny, obrotowy pierścień z karbami, bez luf                                |
| Dyrektor Orbis | `enemy_orbis_director` | Snajper     | płaszcz do kostek z białą lamówką i zielonymi pasami, wysoki kołnierz, szerokie płaskie barki, zielony emiter na ramieniu     |
| Dowódca Orbis  | `enemy_orbis_lead`     | Snajper     | ciężki pancerz, szerokie naramienniki, biała szarfa, plecak z antenami w kształcie V                                          |
| Szef ochrony   | `enemy_security_chief` | Egzekutor   | skrzynkowy hełm z kratą, kwadratowe naramienniki z pasami bursztyn/biel, egzoszkielet nóg i rąk, zasilacz z tubami            |

Skale z danych zostają (Łowca 0,92, Dyrektor 1,2, Dowódca 1,07, Szef ochrony 1,5), więc wysokość postaci i hitboxy są te same. Bossowie Orbis są rozpoznawani jako strzelcy także po nazwie modelu (`rifleman()` w `enemyAnimation.ts`). Akcenty frakcji: bursztyn (`mat_neon_amber`), biel (`mat_helix_shell`), zieleń (`mat_neon_green`); emisja wrogów zostaje czerwona. Hurtboxy: `npm run bake:hitboxes` (Haker pominięty jak Dron). Kontrola: `?scene=ai-test&debug=1`, `spawn hunter`, `spawn rozstrojony`, `spawn hacker`, `spawn orbisDirector`, `spawn orbisStrikeLead`, `spawn securityChief`; test `tests/unit/enemyModelsV2.test.ts`.

## Wzorzec — strażnik symulacji (boss1)

Boss runu na mapie `boss1` („Wnętrze symulacji”). Test: `?scene=room-test&room=boss1&debug=1`.
Dane: `src/data/enemies/paragon.json` — 1600 HP, rig Egzekutora w skali 1,5,
`counterOnReflect` jak u Dyrektora Orbis. Wygląd (`src/render/paragonView.ts`, strojenie
`render.paragon`): ciemne szkło z czerwoną krawędzią Fresnela, siatką konstrukcyjną i pasem
skanu, aureola i 14 orbitujących odłamków. Aureola idzie za głową, a odłamki za biodrami
(`haloAboveHeadM`, `haloFollowRate`, `shardFollowRate`), także w wyskoku do uderzenia. Przy
zapowiedzi odłamki przyspieszają i zbliżają się do ciała. Trafienie wywołuje glitch, czyli wycięte poziome plastry ciała.

| Faza | Początkowe HP | Co zapowiada Wzorzec                                          | Odpowiedź gracza                                |
| ---- | ------------- | ------------------------------------------------------------- | ----------------------------------------------- |
| I    | 100%          | Salwa 5 pocisków, uderzenie (5,5 m), niska linia lasera       | Odbij salwę, wyjdź z kręgu, przeskocz linię     |
| II   | 65%           | Salwa 7, wysoka linia, teleport (gridHack), dwóch Szturmowców | Ślizg pod linią, opuść krąg, czyść przywołanych |
| III  | 30%           | Salwa 9, uderzenie 6,5 m, dłuższy laser, teleport, tarcza     | Złam tarczę mocą lub odbitym pociskiem          |

Arena reaguje na walkę (`roomScene` → `SimulationVoid`): `boss_phase` zmienia paletę i
szyk monolitów oraz puszcza falę skanu, `enemy_telegraph` rozjaśnia podłogę pod bossem
(przy `slam` dochodzi fala w chwili uderzenia), teleport puszcza fale w obu punktach, a
śmierć bossa wywołuje „derez”, czyli wyciszenie i wybielenie świata.

## Złomiarz — mech bojowy Kurogane Arms MK-II (boss2)

Boss runu na mapie `boss2` („Złomowisko Kurogane Arms”). Test:
`?scene=room-test&room=boss2&debug=1`, potem `god`, `boss respawn`, `boss pattern <rodzaj>`
(`fan`, `slam`, `summon`, `swarm`, `malfunction`), `boss phase 2|3`.
Dane: `src/data/enemies/scrapMech.json` — 1900 HP, 1,5 m/s, obrót 55°/s, ciało 4,4 m
(kapsuła r = 0,95 m). Własny widok zamiast GLB (`boss.view: "scrapMech"`,
`src/render/scrapMechView.ts`, strojenie `render.scrapMech`): bryła z prymitywów z teksturą
`mech_armor`, barwy Kurogane (grafit, ochra, bursztynowe oko i pasy świetlne, reflektor na głowie z addytywnym snopem omiatającym teren, płyty bioder,
węże hydrauliczne, bębny amunicji, antena-talerz), **bez czerwieni
wrogów** — czerwone zostają tylko zapowiedzi ataków i pociski. Animacja proceduralna: ciężki
chód z osiadaniem, obrót „serwem” skokami, oddech hydrauliki, karabiny unoszone w zapowiedzi
i odrzut przy strzale (lufy na zmianę, `alternateMuzzle`), tupnięcie uniesioną nogą, luk ula
na plecach (`swarm`) i luk brzuszny (`summon`). Co 5–11 s kosmetyczne zacięcie: iskry
i zamrożenie ruchu na `freezeS`; trafienie sypie iskrami; po śmierci kolana się uginają
i kadłub pada do przodu.

| Faza | Początkowe HP | Co robi Złomiarz                                                                        | Odpowiedź gracza                                        |
| ---- | ------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| I    | 100%          | Ciężki pocisk (1–2, 8,5–9 m/s, 24–28 + wybuch 2,2 m), tupnięcie 4,5 m, 2 roboty, awaria | Unik w bok albo odbicie ostrzem (kontra), odejdź od nóg |
| II   | 62%           | Salwy 2–3, rój 6 dronów kamikaze, roboty, awaria                                        | Zestrzel rój albo uciekaj, bij w czasie zacięcia        |
| III  | 30%           | Salwy 2–4 szybsze, rój 8, rozstrojenie co 4 wzorce (1,8–2,6 s, ×1,3)                    | Okna zacięć to główne okazje do obrażeń                 |

Nowe wzorce bossa (`enemySchema.ts`, `boss.ts`):

- `fan` przyjmuje opcjonalnie `visualScale` (większa bryła pocisku w `ProjectileRenderer`),
  `projectileTags` i `explode: { radiusM, damage }` — wybuch rani wszystko w promieniu poza
  bossem, także jego sługi.
- `swarm` — jak `summon` (osobna zapowiedź i animacja), z `heightM` nad stopami bossa.
  Limit `maxMinions` liczy się teraz osobno dla każdego `enemyId`.
- `malfunction` — awaria modułu sterującego: `shotCount` ciężkich pocisków drużyny
  `neutral` w sługi bossa (bez sług: losowe kierunki), potem zacięcie `stallS` z oknem
  `vulnerableMult` (ten sam mechanizm co kontra po złamaniu tarczy).

Sługi (`bossMinion: true` — poza falami areny i bramką TTK):

- **Robot złomiarz** (`scrapBot`, archetyp `drone`, `look: "scrapBot"`): 32 HP, unosi się
  0,75 m nad ziemią, seria 2 × 5 obrażeń z 6 m. Bryła: skrzynka z ramieniem spawalniczym.
- **Dron kamikaze** (`kamikazeDrone`, `drone.kamikaze`): 5 HP, 6,2 m/s, leci wprost na gracza
  wężykiem (`weaveRadS`), wybucha w `triggerM` (6 obrażeń w 1,8 m, zdarzenie `explosion`)
  albo po `fuseS` = 9 s. Da się go zestrzelić i chwycić mocą.

## GOLIAT — mutant z laboratorium (boss3)

Boss runu na mapie `boss3`. Dane: `src/data/enemies/goliat.json` (1900 HP, 7,6 m/s, trzy fazy).
Widok: `src/render/mutantView.ts`, pozy w czystej funkcji `mutantPose`, strojenie `render.mutant`,
model `enemy_goliat.glb` z `tools/models/goliat.py`. Lampa na środku hali wisi
2 m nad jego głową; przed bielą chroni go wspólne kolano jasności (`tuning.surfaceLight`).

| Wzorzec                  | Działanie                                                            | Odpowiedź gracza                     |
| ------------------------ | -------------------------------------------------------------------- | ------------------------------------ |
| `swipe`                  | sierpowy w łuku; wariant z `downS > 0` (oburącz) przewraca           | wyjście poza czerwone pole, unik     |
| `charge`                 | taran po torze; ściana lub filar kończy go ogłuszeniem (`wallStunS`) | ustawić się przed filarem i uskoczyć |
| `leap`                   | skok w miejsce gracza, fala przy lądowaniu                           | wyjść z pola                         |
| `wave`                   | pierścień Rezonansu po podłodze, przewraca                           | przeskoczyć                          |
| `fan` z `#fire` `#heavy` | kula ognia: wybuch i podpalenie                                      | osłona; zwabić kulę w żołnierzy      |
| `summon`                 | wezwanie żołnierzy Kurogane                                          | zabić albo wystawić na ciosy GOLIATA |

- Ciosy i kule (`friendlyFire`) ranią też żołnierzy, a ogień ich podpala.
- `boss.escort`: obstawa od początku walki. `boss.approach`: bieg do celu między wzorcami, omija
  przeszkody. Gdy cel stoi wyżej niż `highM` (pomost, szczyt skały), boss odchodzi na `retreatM`
  i używa tylko wzorców, które tam sięgają: `fan`, `summon`, `rain`, `blink`, `throw`, `split`.
  Każda faza bossa z `highM` musi mieć co najmniej jeden z nich (`bossDuelRooms.test.ts`).
- `minRangeM`/`maxRangeM` ograniczają odległość, z której wzorzec może się zacząć.

## Kontrola modeli CC0 w 30 sekund

`?scene=ai-test&debug=1`, `god`, `kill all`; następnie
`spawn assaulter 1`, `spawn gunner 1`, `spawn sniper 1`, `spawn shielder 1`,
`spawn executor 1`. Obejrzyj sylwetki, płynne przejście chodu w przygotowanie
ciosu i celowanie, broń niesioną przez dłonie oraz tarczę niesioną przez klatkę
piersiową. Włącz Skupienie, sprawdź zatrzymanie ciała przy hitstopie,
po czym `kill all` — ma pozostać rozpad na odłamki. Dla feel zwróć uwagę na
czytelność zapowiedzi, szybki cios w dotychczasowym oknie obrażeń oraz recoil
każdego strzału. Do obciążenia użyj `kill all`, `spawn assaulter 30` i obróć
kamerę od grupy; mixery poza kadrem mają przestać aktualizować kości.

## Przewrócenie i kip-up (S0-08)

Trafienie z odrzutem `knockback >= tuning.enemies.stunKnockback` u humanoidów
chodzących (assaulter, gunner, sniper, shielder, executor; bez dronów, hakera,
wieżyczki i bossa) zapisuje w snapshocie `knockdown` (kierunek odrzutu).
Całe ogłuszenie po przewróceniu
trwa 1,10 s (`tuning.enemies.knockdownStunS`) i daje czas na kolejne trafienie.
Po upadku (0,22 s) wróg leży 0,26 s. Przez kolejne 0,62 s zarzuca nogi za głowę,
wybija się z łopatek, ląduje w przysiadzie i wraca do pozy bojowej. Przy kontakcie stóp
z podłożem pojawiają się iskry. Tarczownik opuszcza tarczę na cały czas ogłuszenia.
Poza z `tuning.vfx.enemyKnockdown` przesuwa i obraca hurtboxy tak, by można było
trafić leżącego wroga. Kapsuła ruchu zachowuje swój kształt. Blisko ściany
wspólne przesunięcie modelu i hurtboxów odsuwa głowę od powierzchni.
Ciężki cios bez przewrócenia (`PIERCE_BLOCK_TAG`) ogłusza na czas z definicji
wroga (`stunOnHeavyS`). Przy ogłuszeniu od takiego ciosu lub od statusu
widok odtwarza `Hit_Chest`.

W `?scene=ai-test&debug=1` użyj `spawn assaulter 3` i `knock`, aby odrzucić
wrogów od gracza. `knock 90` kieruje odrzut wzdłuż osi +X świata.
`timescale 0.1` spowalnia ruch.

## Reakcja widoku na trafienie

Dodatnie, nieśmiertelne obrażenia wyzwalają krótkie wychylenie tułowia lub drona.
`headshot` dodaje wychylenie głowy. Widok nakłada pozę po animacji i wygasza ją
po `enemyFlinchDurationS`. Po serii trafień (`enemyMotions.slump`) sylwetka garbi się dopiero po ostatnim
odrzucie i prostuje się powoli; atak lub celowanie prostuje ją szybciej. Tik statusu nie wyzwala reakcji. Mikroodrzut broni
działa osobno przez `damage_dealt.knockback`.

U lekkiej piechoty pierwszy odruch głowy i podążający ruch tułowia
mają wspólną siłę zależną od obrażeń. Względem `enemyFlinchReferenceDamage`
(25) skala rośnie od `flinchFloor` (42%) do 100%. Pełne wychylenie głowy
wynosi 36° po 42 ms. Redukcja ruchu nadal osłabia pozę. Kolejne trafienia
w serii korzystają ze sprężyn głowy, tułowia, barków i bioder zależnie
od strefy. Reakcja widoku nie przesuwa pól trafienia.

W `?scene=ai-test&debug=1` użyj `hit 10` dla flincha, `slam` dla podrzutu
i uderzenia w filar, a `kill all` dla kierunkowego upadku i rozpadu.

## Cel wroga: gracz albo sojusznik

Gdy scena poda `EnemyDependencies.getTargetFor`, `EnemyManager.spawn` daje każdemu wrogowi własne
`getTarget` (wybór `selectHostileTarget`, `docs/systems/allies.md`). Kod archetypów pyta o cel tak
samo jak wcześniej; dyrektor i `targetForward` nadal używają wspólnego `getTarget` (gracz).

W M04 pokój przechowuje rolę sabotażysty przy identyfikatorze wroga. W promieniu
28 m od środka sprawnego wagonu sabotażysta celuje w najbliższą powierzchnię
hurtboxa na połowie wysokości pudła. Pocisk lub cios musi fizycznie trafić.
Gracz w odległości poniżej 5 m od sabotażysty lub gracz zadający mu obrażenia
przejmuje uwagę na 4 s czasu symulacji. Kolejny bodziec odnawia ten czas.
Poza zasięgiem wagonu i po zakończeniu eskorty wraca zwykły wybór celu drużyny.

## Wykrywanie

Spotkanie z polem `stealth` tworzy strażników z osobną warstwą czujności. `EnemyManager` aktualizuje ją przed krokiem archetypu. Patrol używa istniejącego celu marszu, a cel walki staje się dostępny przy namierzeniu. W zwykłych starciach manager przekazuje archetypom dotychczasowe zależności. Model, strojenie i instrukcja sceny znajdują się w [opisie skradania](stealth.md).

## Helixa Dynamics

Oba archetypy mają `missionOnly: true`. Scena `?scene=helix-test&debug=1` ustawia dwóch ochroniarzy i sanitariusza w hali z osłonami.

**Ochroniarz** używa AI strzelca. Ma 72 HP, prędkość 2,72 m/s, obrót 245°/s, odporność na odrzut 55% i telegraf serii 0,85 s przed skalowaniem trudnością. Pociski zadają ×0,90, ostrze ×1,60. Opcjonalna mapa `damageTakenScale` skaluje trafienie we wspólnym `DamageSystem`, po obronie i przed zmianą HP. Kolejność dopasowania to `#melee`, `#power`, `#gun`. Brak pola lub zgodnego tagu daje mnożnik 1. Symulator korzysta z tego samego mechanizmu.

**Sanitariusz** (`helixMedic`) od B-Z13 leczy zamiast rzucać: blok `heal` w JSON (`rangeM` 9, `hpPerS` 14, `minMissingFrac` 0,15, `maxChannelS` 4, `cooldownS` 2,5, `requiresLos`, `selfHeal`, opcjonalnie `interruptDamageFrac` 0,15 i `seekRangeM`, domyślnie 2 × `rangeM`). Wybiera żywego wroga (nie bossa, nie siebie) z największym brakiem HP, co najmniej `minMissingFrac`, w zasięgu i z linią wzroku (`pickHealTarget` w `medicHeal.ts`). Gdy cel jest dalej lub zasłonięty, podchodzi; gdy gracz go widzi, najpierw szuka pozycji za osłoną, z której sięga wiązka. Potem stoi (stan `telegraph`, ramię uniesione) i leczy `hpPerS × dt` przez `Health.heal` aż do `maxChannelS` albo pełnego HP, a każdy krok emituje `enemy_healed` i `health_changed` (tag `#heal`). Wiązkę przerywa: obrażenia zebrane w trakcie ≥ `interruptDamageFrac` × jego maxHP, ogłuszenie, utrata LOS lub zasięgu (+15%), śmierć albo pełne HP celu, gracz bliżej niż `panicRangeM`. Po każdym zakończeniu działa `cooldownS`. Bez rannych trzyma pasmo 10–16 m jak dotąd, ale nie rzuca trucizny. Dane bez bloku `heal` (Truciciel, `poisoner`) zachowują dotychczasowy rzut. Dostęp do sojuszników: `EnemyDependencies.allies()` (`AllyView`: id, pozycja, HP, maxHP, boss, `chestY`), dostarcza `EnemyManager`. Widok: `HealBeamView` (`healBeamView.ts`, dopinany w `createEnemyView`) rysuje zielony zbiornik z emiterem na plecach, pulsującą wiązkę do piersi leczonego, zieloną poświatę i dwa pierścienie pod nim; pozycje bierze z `EnemySnapshot.healBeam`. Pasek HP nad wrogiem rośnie sam (czyta zdrowie). Debug: `?scene=ai-test&debug=1`, `spawn helixGuard 2`, `hit 38`, `spawn helixMedic`. Pole `requiresCompany: true` (schemat wroga) sprawia, że `planWaves` (`src/world/threat.ts`) losuje takiego wroga do fali dopiero, gdy jest w niej już inny wróg; ma je `helixMedic`. Testy: `tests/unit/medicHeal.test.ts`, `tests/unit/threatCompany.test.ts`.

Poniżej opis dotychczasowego rzutu (używa go Truciciel; Sanitariusz zachowuje blok `medic` dla `helix fog` i paniki): Rzucający ma 32 HP i utrzymuje 10–16 m. Poniżej 7 m porzuca osłonę i wycofuje się. Pisk celowania i zamach trwają 1,15 s. AI przewiduje poziomy ruch celu, szuka podłoża pod miejscem upadku i sprawdza odcinki paraboli w świecie Rapiera. Po rzucie szuka zasłoniętej pozycji. Odnowienie trwa 5 s.

Mgła ma promień 2,6 m i trwa 4,5 s. Przy stopach gracza odświeża pojedynczy status `slowed`. Jego modyfikator `Stats.moveSpeed` wynosi ×0,65. Tik zadaje 1 obrażenie co 0,25 s. Po wyjściu lub rozproszeniu chmury status wygasa po 0,35 s i usuwa wyłącznie własny modyfikator. Wrogowie mogą przechodzić przez chmurę. Limit sceny wynosi cztery strefy. Po lądowaniu piątej strzykawki znika najstarsza strefa. `EnemyManager.medicFog` przechowuje stan także po śmierci rzucającego. `MedicFogView` interpoluje strzykawki i rysuje niskie obłoki jedną instancjonowaną siatką, a pod nimi chorobliwie zieloną plamę na ziemi. Gracz stojący w chmurze widzi ją pod nogami, a czerwona krawędź pokazuje zasięg.

Płyty pancerza Helixy mają materiał `mat_helix_shell`. Ten rodzaj stylu ma kolor `tuning.render.helixShell` (sterylna, brudna biel) i słabszą czerwoną poświatę krawędzi wroga. Kombinezon pod płytami to zwykły `mat_enemy_dark`.

Do zrzutów włącz `god`. Komenda `helix freeze` zatrzymuje lub wznawia AI. Na zatrzymanej scenie `helix spawn guard` ustawia ochroniarza 4 m przed kamerą. `helix spawn medic` dodaje sanitariusza w odległości 13 m, a `helix freeze throw` zatrzymuje AI podczas zamachu. `helix fog` wymusza lądowanie pod graczem. `helix stats` wypisuje HP i stan każdego wroga, liczbę stref, status gracza i jego prędkość bazową oraz wynikową.

## Chimera

Okaz z kriokokonu run3 ma bazowo 220 HP. Kroczy z prędkością 1,55 m/s, po 1,5–4,3 s rusza sprintem do 6,9 m/s. Przed ciosem sygnalizuje zamach lewą, prawą lub obiema łapami. Po wymachu ma 38% szans na dezorientację. Po regeneracji przez 1,85 s rozgląda się i nie podejmuje pościgu. Początek sprintu daje 7% szans na wybór pobliskiej jednostki Kurogane. Własny gatunek jest wykluczony. Walka i animacje korzystają z tego samego wariantu zamachu.

**Wygląd.** Wróg i okazy w kokonach mają jedno ciało: `tools/blender/chimera_body.py` rzeźbi je polem odległości (mięśnie, żebra, kręgi, dłonie ze szponami), wypala mapy `public/assets/textures/chimera/{skin,skin_normal}.webp` i zapisuje `chimera_body.blend` z UV i wagami. `tools/blender/chimera.py` dodaje wrogowi czerwone szparki oczu, zęby, obrożę z urwanym przewodem maski, porty kręgosłupa i zwisający przewód. Skóra to `mat_chimera_feral` (`src/render/chimeraSkin.ts`): z daleka przechodzi w czerwoną sylwetkę jak każdy wróg. Siła reliefu, doświetlenie i krawędź: `tuning.render.chimera`. Palce mają `noOutline`, bo tusz grubszy od palca robił z dłoni czarną plamę.

**Animacje.** Pozy liczy `chimera.py`: nogi z odwrotnej kinematyki, ramiona i głowa względem podłoża. Klipy: `Idle_Loop` (4 s, ciężki oddech, tiki głowy i palców), `Walk_Loop` (skradanie, krok 1,35 m), `Jog_Fwd_Loop` (zryw z tułowiem prawie poziomo, krok 3,7 m), `Lost` (chwyt za skroń i zataczanie), `Ready*`/`Claw*` (lewa, prawa, oburącz z odchyleniem i rykiem), `Hit_Head`, `Hit_Chest` i `Death` (`enemies.chimeraDeathClipS`, 0,95 s: cios łamie postawę, kolana puszczają, ciało zwija się w kłębek i dopiero wtedy się rozpada). Chód i bieg mają wspólną fazę (`gaitPhase`), więc w przejściu do sprintu nogi się nie mijają. Długości kroku są w `clipStrideM` i muszą zgadzać się z `WALK_STRIDE` i `RUN_STRIDE`, a chwila ciosu w klipie z `swingActiveS / (swingActiveS + recoveryS)` (`IMPACT`).

Budowa po zmianie ciała: `chimera_body.py` → `chimera.py` → `sets/kurogane_lab.py -- --only lab_cocoon_tall lab_cocoon_tall_cryo lab_cocoon_incubator` → `node tools/hitboxes/bake.mjs enemy_chimera`. Podgląd póz bez eksportu: `chimera.py -- --preview KATALOG`.

Chimera występuje w puli sektora Kurogane i w czwartej fali areny. W scenie `?scene=chimera-test` dwie chimery zaczynają obok szturmowca. Pojedyncze klipy: `?scene=anim-test&enemy=chimera&light=noir&auto=1&case=run-f` (także `walk-f`, `stun`, `death-f`).

## Dr Agata Lind

Scena `?scene=boss-test&boss=lind` zawiera sześć kolumn i cztery stanowiska aparatury. Komendy `boss phase 1|2|3`, `boss pattern push|barrier|grab|summon` oraz `boss ttk` pozwalają sprawdzić przebieg walki. Fazy zaczynają się na 100%, 65% i 30% z 3400 HP.

| Wzorzec      | Działanie i kontra                                                                                                                                                                                                                                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pchnięcie    | Dłoń ładuje się przez 0,8 s. Stożek 70° sięga 13 m. Trafienie zadaje 18 obrażeń i pcha z prędkością 13 m/s przez maks. 0,4 s. Kontakt kapsuły z przeszkodą w tym czasie dodaje 12 obrażeń po wygaśnięciu ochrony po trafieniu. Pomaga osłona lub wyjście ze stożka.                                                                                      |
| Bariera      | Sektor 120° przez 4 s pochłania ostrzał z przodu. Strzał z flanki lub tyłu zadaje obrażenia. Ciężki cios ostrza, moc z odrzutem co najmniej 9 lub wybuch EMP łamią tarczę. Lind jest ogłuszona przez 1,2 s, a przez 2 s otrzymuje ×1,5 obrażeń.                                                                                                          |
| Chwyt        | Od drugiej fazy wiązka przez 1 s śledzi cel. Boczny dash lub pojedyncze trafienie za co najmniej 25 przerywa namierzanie. Osłona między Lind a celem powoduje rzut najbliższą aparaturą w promieniu 20 m. Odłamek leci 12 m/s i zadaje 15 obrażeń. Bez osłony Lind unosi gracza o 1 m w ciągu 1 s, unieruchamia go, po czym rzuca w dół za 24 obrażenia. |
| Wezwanie     | W Kalibracji para dronów, w Przeciążeniu wzorca para szturmowców w punktach spawnu. Limit dwóch żywych sług jest wspólny.                                                                                                                                                                                                                                |
| Rozstrojenie | W trzeciej fazie po dwóch wykonanych wzorcach pojawiają się drgawki na 1,5–2 s i mnożnik obrażeń ×1,75. Pchnięcie i Chwyt mają odnowienia 0,5 i 0,6 s oraz odchylenia do ±42° i ±8°. Bariera wytrzymuje jedno frontalne trafienie lub 1,5 s.                                                                                                             |

Po pokonaniu Lind pozostaje na arenie z wyłączoną kolizją i implantem. Własny model `enemy_lind` korzysta z potoku Helixy i klipów manekina CC0.

## Takt Chóru na targu

W spotkaniach M18 przeciwnicy ustawiają się przed atakiem. Bramkę `attackGate(id, leadS)` sprawdzają przed wejściem w zamach lub celowanie. Po pełnym czasie zapowiedzi zaczyna się wymach albo pada pierwszy strzał salwy. Kolejne pociski zachowują odstępy określone w danych broni. Tymon używa parowalnego ciosu, a pojmanie i wznowienie walki usuwają jego hitbox i zwalniają token. Po wyłączeniu Chóru kolejne ataki rozpoczynają się zgodnie ze zwykłym czasem przygotowania.

## Dowódca oddziału uderzeniowego Orbis

`orbisStrikeLead` ma 685 HP i prędkość ruchu 4,6 m/s. Używa modelu `enemy_sniper` w skali 1,07. W jednej fazie przeplata wachlarz trzech pocisków z zakłóceniem `gridHack`. W „Palaczu” towarzyszy mu dwóch tarczowników i dwóch hakerów. Miejsce jego śmierci wyznacza pozycję tabletu.

## Poza a trafienie

Humanoidy korzystają z próbek co 1/30 s w `src/data/hitboxes/`. Krok symulacji interpoluje końce odcinków kości, obraca je o kierunek ciała i uwzględnia wychylenie. U wrogów ze wspólnymi klipami (`enemy_motions`) wychylenia nie dodaje, bo mają je klipy. Tułów i głowę niesie wtedy ta sama miednica co w widoku: obniża się w podporze i wyprzedza stopy w biegu (`walkingLegs`). Egzekutor, Kolos i szef ochrony mają szkielet powiększony w samym modelu (1,2×), o czym `modelScale` nie wie. `rigSize` odczytuje to z wypieku i powiększa wspólne klipy, więc strefa głowy leży na hełmie. Pilnuje tego `animRun.test.ts` („strefy trafień leżą na modelu”). Czas klipów chodu i biegu wynika z przebytej drogi i długości kroku modelu. Po zmianie GLB należy uruchomić `npm run bake:hitboxes`. W scenie `?scene=hitbox-test&debug=1` komenda `hitbox show` pokazuje geometrię Rapiera.

Kapsuła klatki jest szersza od szyi i zachodzi na głowę, więc strzał w hełm wchodzi najpierw w klatkę. Rozstrzyga to `struckHurtbox`: gdy głowa tego samego wroga leży na linii strzału nie dalej niż promień klatki za punktem wejścia, a strzał mija jej środek o najwyżej `tuning.damage.headThroughChest` promienia (0,7), trafienie liczy się jako głowa. Muśnięcie szyi zostaje klatką, więc odbity pocisk Zwrotu nadawcy, celujący w tors, nie zamienia się w strzał w głowę. `EnemyBody` wskazuje głowę w `Hurtbox.headHandle` tylko u wrogów ze szkieletem. Tarcza, kończyny i strzał od dołu przez cały tułów działają bez zmian. Pilnuje tego `headshotZone.test.ts`.

### Warianty danych (B-Z10)

Siedem wrogów to tylko nowy plik JSON i własny model na istniejącym archetypie (`kind`); zachowanie zmieniają liczby, kod archetypów bez zmian. Pule: `src/data/sectors/kurogane.json` i `bulwar.json` (waga 1, odblokowanie od warstwy 2–3); do misji fabularnych nie wchodzą.

| Wróg                           | Model                | `kind`      | Liczby (różnica od bazy)                                                               | Sylwetka                                                                                                                                      |
| ------------------------------ | -------------------- | ----------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Ostrzarz (`bladeDancer`)       | `enemy_blade_dancer` | `assaulter` | HP 42, ruch 4,9, `telegraphS` 0,25, `cooldownS` 0,45, cios 9, zasięg 1,9               | dwa długie bursztynowe ostrza wzdłuż przedramion, szeroki stożek spódnicy hakama, bursztynowe obi i rogi na hełmie                            |
| Pancernik (`carapace`)         | `enemy_carapace`     | `shielder`  | HP 120, ruch 2,0, tarcza 180° (baza 120°), cios 14                                     | biała skorupa-kopuła nad plecami i barkami, szeroka biała wygięta tarcza ze skrzydłami, świecący plecak pod skorupą                           |
| Ciężki karabin (`heavyGunner`) | `enemy_heavy_gunner` | `gunner`    | HP 80, ruch 1,9, obrót 120°/s, seria 11 co 0,09 s, pocisk 5, przerwa 2,6 s             | duży minigun (wiązka 6 luf, 0,7 m) nisko przed tułowiem, prostopadłościenny plecak-magazyn szerszy niż barki z taśmą amunicji, szerokie barki |
| Strzelba (`shotgunner`)        | `enemy_shotgunner`   | `gunner`    | zasięg 4 (pasmo 2,5–5,5, maks. 8), rozrzut 14°, seria 3 co 0,05 s, życie pocisku 0,7 s | gruba krótka strzelba, kaptur, długi płaszcz, pas z nabojami                                                                                  |
| Pistolero (`pistolero`)        | `enemy_pistolero`    | `gunner`    | HP 30, `strafeScale` 0,85, pojedyncze strzały co 0,6 s, pocisk 8                       | dwa pistolety, kapelusz z szerokim rondem, poncho, rozpięty płaszcz                                                                           |
| Truciciel (`poisoner`)         | `enemy_poisoner`     | `medic`     | jak Sanitariusz (ten sam blok `medic`), bez `missionOnly`                              | maska gazowa z filtrem i zielonymi goglami, kanistry na plecach, wąż, dysza w dłoni                                                           |
| Pełzacz (`crawler`)            | `enemy_crawler`      | `assaulter` | HP 18, ruch 6,2, cios 6, zasięg 1,1, ciało 0,75 m                                      | czworonóg bez szkieletu, kolce grzbietowe z zielonymi gruczołami, ogon z kolcem                                                               |

Modele humanoidalne to ten sam manekin i klipy co baza (`enemies_v2.py`, tabela `ROLE`), z hurtboxami z `npm run bake:hitboxes`. Pełzacz jest kadłubem bez szkieletu animowanym proceduralnie przez `EnemyView` (węzły `arm_upper_*`, `leg_upper_*`, kolana `*_lower_*`; puls zapowiedzi na `visor` i `baton_tip`), bez hurtboxów z pliku (jak Dron) — zostaje kapsuła z `body`. Truciciel używa tego samego rozbicia zamachu rzutu co Sanitariusz (`views.ts`). Kontrola: `?scene=ai-test&debug=1`, `spawn bladeDancer`, `spawn carapace`, `spawn heavyGunner`, `spawn shotgunner`, `spawn pistolero`, `spawn poisoner`, `spawn crawler`; test `tests/unit/enemyVariantsZ10.test.ts`.

Ograniczenia liczb (nie dopisano mechanik): słaby punkt Pancernika działa od B-Z12 (pole `weakPoint`, opis w sekcji „Słaby punkt”): trafienie od tyłu w pasmo wysokości plecaka mnoży obrażenia ×2,5, a tarcza 180° dalej blokuje przód, Strzelba nie ma pocisków „na strzał” (seria 3 pocisków co 0,05 s), a łatwe parowanie Ostrzarza wynika z krótkiego zamachu i małego ciosu (schemat nie ma osobnego okna parowania wroga).

## Słaby punkt (B-Z12)

Opcjonalne pole `weakPoint` w danych wroga: `{ region: "back", multiplier, arcDeg, minHeightM, maxHeightM }`. `EnemyManager.spawn` rejestruje je w `DamageSystem.setWeakPoint`; resolver (`src/enemies/weakPoint.ts`, czysta funkcja `weakPointMultiplier`) zwraca mnożnik, gdy kierunek trafienia (`DamageInfo.dir`) leży w łuku `arcDeg` zgodnie z kierunkiem patrzenia wroga (trafienie od tyłu), a punkt trafienia (`DamageInfo.point`) mieści się w paśmie `minHeightM`–`maxHeightM` nad stopami. Trafienie bez `point` lub `dir` nie jest słabym punktem. Mnożnik działa po obronie, więc zablokowane tarczą trafienie z przodu go nie dostaje; `damage_dealt` niesie wtedy `weakPoint: true`, a HUD pokazuje zielony okrąg wokół krzyżyka (inny niż bursztynowy romb głowy). Pancernik: `×2,5`, łuk 140°, pasmo 0,6–1,25 m (model: `weak_core` na wysokości 0,76–1,04 m). Test: `tests/unit/weakPointZ12.test.ts`.

### Mechaniki specjalne Szturmowca (B-Z11): wybuch, doskok, szarża

Każda mechanika to **opcjonalny blok w JSON** wroga na `kind: 'assaulter'` (schemat: `explodeFields`, `leapFields`, `chargeFields` w `enemySchema.ts`; wróg ma najwyżej jedną). Nowy wariant = nowy plik danych. Stan trwającej mechaniki to `EnemySnapshot.move` (`EnemyMoveState`: `kind`, `phase`, `t`, `durationS`, punkty/kierunek); zwykła maszyna stanów `Assaulter` stoi w tym czasie, a `state` przyjmuje istniejące wartości (`telegraph` — zapowiedź, `swing` — lot / bieg, `recovery` — bezbronność), więc animacje bez zmian. Zapowiedź, ścieżka i skutek żyją w `assaulter.ts` (`tryStartMove`, `stepMove`), funkcje czyste w `assaulterMoves.ts`, wybuch w `explosion.ts` (wspólny z dronem kamikaze), rysowanie zapowiedzi w `moveTelegraphView.ts`.

| Wróg                         | Model / look   | Blok danych      | Liczby                                                                                                                                                      |
| ---------------------------- | -------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kamikadze (`bomber`)         | `enemy_bomber` | `explode`        | HP 40, ruch 5,4; od 2,5 m zapowiedź 0,6 s, promień 3 m, 38 w środku (spadek do 50% na brzegu), rani też wrogów                                              |
| Skoczek (`leaper`)           | `enemy_leaper` | `leap`           | HP 44, ruch 5,0; zasięg 4–8 m, kuca 0,45 s, lot 0,55 s (apex 1,6 m), cios 22 w promieniu 1,2 m, bezbronny 0,6 s, odnowienie 3,5 s                           |
| Taran (`ram`)                | `enemy_ram`    | `charge`         | HP 100, ruch 3,6, `knockbackResist` 0,8; zasięg 5–14 m, zapowiedź 0,7 s, bieg 11 m/s do 16 m, cios 30 + odrzut 9, ogłuszenie 2 s na ścianie, odnowienie 5 s |
| Dron kamikadze (`bombDrone`) | `look: "bomb"` | `drone.kamikaze` | HP 18, ruch 5,4; istniejący blok `kamikaze`, wybuch 26 w promieniu 2,8 m, bez `bossMinion` (wchodzi do puli Bulwaru)                                        |

Reguły:

- **Wybuch.** Kamikadze biegnie na gracza do końca zapowiedzi (czerwony krąg promienia wybuchu na ziemi rośnie, diody na ładunkach migają coraz szybciej, dźwięk `telegraphFuse` narasta). Zapowiedź nie ustaje po odskoku, więc kontrą jest dystans (poza 3 m) albo doskok w bok. Zabity **w zapowiedzi** wybucha w miejscu (rani gracza i wrogów obok, w tym wywołuje kolejne wybuchy), zabity **wcześniej** pada bez wybuchu (decyzja: nagroda za zabicie z dystansu). Mocny cios przerywa zapowiedź (ogłuszenie) bez wybuchu. Obrażenia z `explode.damage` skaluje poziom wroga jak zwykły cios (`scaled()`).
- **Doskok.** Czerwony krąg lądowania śledzi gracza do końca kucnięcia i **zamarza w chwili wybicia**; lot jest łukiem z góry (bez kontrolera postaci, kolizje sprawdza raycast przy wybiciu). Cios po lądowaniu dotyka tylko gracza w promieniu `hitRadiusM`. Lotu nie przerywa nic poza statusem ogłuszenia; kara za nietrafienie to `landRecoverS` bezbronności. Wymaga żetonu ataku dyrektora (`requestToken('melee')`), jak zwykły cios.
- **Szarża.** Kierunek zamarza na początku zapowiedzi (czerwona linia na ziemi), Taran **nie skręca**. Trafiony gracz: obrażenia + `knockback` w `DamageInfo`, odepchnięcie gracza (`knockback` m/s przez `knockbackS` = 0,25 s tym samym mechanizmem co `push` bossa Linda, `physicsArena().moveTarget`, zatrzymuje je ściana) i koniec szarży. Zablokowanie drogi (ściana, brak przesunięcia ≥ 60% kroku) kończy się ogłuszeniem `wallStunS`, uderzeniem o ścianę (`resolveWallSlam`: obrażenia własne `wallSlamDamage`, wstrząs, hitstop) i odnowieniem. Strzał w zapowiedzi szarży nie przerywa jej; mocny cios (`#heavy` albo odrzut ≥ `stunKnockback`) tak. Żeton ataku jak u Skoczka.
- **Trudność.** `definitionFor` skaluje `explode.fuseS` i `windupS` przez `difficulty.telegraph`, a `cooldownS` przez `difficulty.burstBreak` (tak jak `telegraphS` i `cooldownS` zwykłego ciosu).
- **Pule.** Kamikadze, Taran i Dron kamikadze — Bulwar (`bulwar.json`, warstwy 2–3), Skoczek — Kurogane (warstwa 2); waga 1, do misji fabularnych nie wchodzą.

Kontrola: `?scene=ai-test&debug=1`, `spawn bomber`, `spawn leaper`, `spawn ram`, `spawn bombDrone`; `window.__neoryder.query('enemyMoves')` zwraca trwające mechaniki. Testy: `tests/unit/enemyMovesZ11.test.ts`, `tests/unit/enemyModelsZ11.test.ts`.

Ograniczenie: odepchnięcie przesuwa kinematyczne ciało gracza bezpośrednio (jak `push` Linda) i nie przechodzi przez `PlayerController`, więc nie ma animacji ani blokady sterowania.

### Ładunki strzelców (B-Z14): granat, moździerz, rakieta, mina

Cztery nowe wrogi na `kind: 'gunner'` z opcjonalnym blokiem ładunku w JSON (`grenadeFields`, `mortarFields`, `rocketFields`, `minesFields` w `enemySchema.ts`; najwyżej jeden). Zamiast pocisku Strzelec woła `OrdnanceSystem` (`ordnance.ts`, `Gunner.launchOrdnance`), więc cała maszyna stanów strzelca (celowanie → seria → przerwa, osłony, żetony strzału) działa bez zmian: telegraf to `aimTelegraphS`, jeden „strzał” serii to jeden ładunek, przerwa to `cooldownS` (Minerka: `mines.intervalS`).

| Wróg                         | Model             | Blok      | Liczby                                                                                                                                                                                   |
| ---------------------------- | ----------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Granatnik (`grenadier`)      | `enemy_grenadier` | `grenade` | HP 55; rzut 4–22 m, 10 m/s, łuk 3,5 m, rozrzut 1,2 m, wyprzedzenie 50% lotu, zapalnik 1,4 s na ziemi, wybuch 30 / promień 3,2 m (spadek 50%), granat ma HP 5; za osłoną przerwa ×0,6     |
| Moździerzowiec (`mortarman`) | `enemy_mortarman` | `mortar`  | HP 50; strzela z 12–40 m bez linii widzenia (pasmo 12–28 m, wycofuje się z bliska), znacznik narasta 1,6 s, pocisk z łuku 18 m, wybuch 45 / promień 3,5 m; pocisku nie da się zestrzelić |
| Rakietnik (`rocketeer`)      | `enemy_rocketeer` | `rocket`  | HP 70; laser 0,8 s (`laserSight`), rakieta 7 m/s, skręt 60°/s, HP 10, żywotność 7 s, detonuje w 0,9 m od gracza, na ścianie albo po zestrzeleniu; wybuch 40 / promień 3 m                |
| Minerka (`minelayer`)        | `enemy_minelayer` | `mines`   | HP 42; co 3,2 s stawia minę 3 m w stronę gracza (maks. 4 na wroga), uzbraja 0,8 s, piknięcie 0,25 s po wejściu gracza w 1,2 m, wybuch 35 / promień 2,6 m; mina ma HP 3                   |

Reguły wspólne:

- **Zestrzeliwanie.** Granat, rakieta i mina to encje drużyny `enemy` (rodzaj `ordnance`) z sensorem w grupie `Enemy` i hurtboxem, więc każda broń gracza (hitscan i pociski) wybiera je jak drona. `OrdnanceSystem` słucha `damage_dealt` z `killed` (rejestruje je z `deathEvent: 'none'`, więc nie liczą się jako zabici wrogowie) i detonuje w miejscu trafienia. Pociski bez ciała (moździerz) mają `shootable: false`.
- **Wybuch.** `detonateBlast` z `explosion.ts`, tagi `#explosion` + `#grenade|#shell|#rocket|#mine`. Rani gracza oraz (z `hurtsEnemies`) wrogów w promieniu. Wybuchy ładunków nie wywołują się łańcuchowo. Zdarzenie `explosion` ma `owner` = id ładunku (przyczyna porażki `ordnance`).
- **Zapowiedzi.** Zawsze czerwone: krąg o promieniu wybuchu na ziemi (granat: od rzutu, wypełnia się przez zapalnik; moździerz: znacznik narasta przez cały lot; mina: krąg dopiero w piknięciu i słaby pierścień zasięgu, gdy uzbrojona), dioda granatu i miny, smuga rakiety. Rysuje je `OrdnanceView` (`src/vfx/ordnanceView.ts`).
- **Rzut zasłonięty.** Tor granatu, wylot rakiety i punkt lądowania są sprawdzane raycastem (`arcClear`, `muzzleClearM`); przy zasłoniętym torze rzut się nie udaje i wróg ponawia po 35% normalnej przerwy.
- **Miny po śmierci Minerki.** Decyzja: miny zostają jeszcze `despawnS` = 10 s (ostrzeżenie dla gracza), potem znikają bez wybuchu; koniec fali/pokoju (`despawnAll`) zdejmuje wszystkie od razu.
- **Moździerz poza Orbis.** W danych nie ma puli sektora Orbis, więc Moździerzowiec trafia do puli Bulwaru (biel i zieleń modelu = frakcja Orbis); gdy pojawi się pula Orbis, wystarczy ją tam dopisać.
- **Pule.** Bulwar: Granatnik (warstwa 2), Minerka (2), Rakietnik (3), Moździerzowiec (3); waga 1; do misji fabularnych nie wchodzą.
- **Pooling.** Ciała fizyczne ładunków pochodzą z puli (`setEnabled`), limit naraz `tuning.enemies.ordnance.maxActive`.
- **Trudność.** `definitionFor` skaluje `grenade.fuseS`, `mortar.markS`, `mines.armS` przez `difficulty.telegraph`, `mines.intervalS` przez `difficulty.burstBreak`; obrażenia ładunków skaluje poziom wroga jak pocisk.

Kontrola: `?scene=ai-test&debug=1`, `spawn grenadier|mortarman|rocketeer|minelayer`; `window.__neoryder.query('enemyMoves')` zwraca także ładunki. Testy: `tests/unit/enemyMovesZ14.test.ts`, `tests/unit/enemyModelsZ14.test.ts`.

### Wsparcie (B-Z15): tarcza, aura, przyzwanie, wieżyczka, dron-tarcza

Nowy archetyp `kind: 'support'` (klasa `Supporter`, `support.ts`) chodzi jak Sanitariusz: trzyma się za frontem (`support.followM`), ucieka, gdy gracz zbliży się na `support.panicRangeM`. Jedna umiejętność na wroga, wybierana blokiem w JSON; wspólny stan trzyma `SupportHub` (`manager.support`, `supportHub.ts`).

- **Osłaniacz** (`warden`, #33): `shieldAlly` `variant: "bubble"` (`rangeM` 10, `shieldHp` 60, `cooldownS` 6). Po zapowiedzi nakłada tarczę na najbliższego niezasłoniętego wroga (nie bossa, nie siebie) przez `DamageSystem.addGuard`: pochłania obrażenia gracza (nie `#status`, nie `#hazard`). Tarcza znika przy pęknięciu, śmierci Osłaniacza lub celu, wyjściu poza zasięg (`enemy_shield_down`: `broken|sourceDied|targetDied|outOfRange`). Widok: wiązka, bańka i pierścienie.
- **Dron-tarcza** (`shieldDrone`, #45): dron `look: "screen"`, `shieldAlly` `variant: "screen"`: wisi `standoffM` przed sojusznikiem na linii do gracza (`pickScreenAnchor`, przepięcie co `reassignS`). Ma własną bryłę trafienia i łapie pociski; jeden dron na sojusznika. Status `jammed` (EMP) opuszcza panel do `offHeightM` i zmniejsza trafialną bryłę do 40%, więc przestaje osłaniać.
- **Sygnalista** (`signaler`, #34): blok `aura` (`radiusM` 8, `moveSpeedMult` 1,25, `cooldownMult` 0,85, histereza `exitMarginM`). Modyfikatory `moveSpeed` i `attackSpeed` idą przez `Stats` (źródło `aura:<id>`), dwie aury się nie sumują, bossowie są pominięci. `attackRate(stats)` skraca odnowienia Strzelca, ciosu Szturmowca i Drona; skoki i szarże Szturmowca oraz odnowienia Sanitariusza aura nie skraca.
- **Wzywacz** (`caller`, #35): `summonAllies` (pierwsze po `firstDelayS` 4 s, co `intervalS` 12 s, zapowiedź `telegraphS` 1 s, `count` 2, `maxAlive` 4, `enemyId` `drone`). Przyzwane jednostki idą przez `deps.spawnEnemy`, nie liczą się do licznika fali. Zdarzenie `enemy_summoned`.
- **Inżynier** (`engineer`, #36): `deployTurret` (zasięg 8–15 m, `deployS` 2,5, `maxTurrets` 1, `turretId` `engineerTurret`, `cooldownS` 6). Stawia w trakcie czerwony pasek i widmo; obrażenia ≥ `interruptDamageFrac` (20%) maxHP przerywają (ogłuszenie `interruptStunS` 0,8, rozpoczęcie od zera). `engineerTurret` to wariant wieżyczki z `missionOnly: true`.

Pule: Bulwar (Osłaniacz, Dron-tarcza, Wzywacz, Inżynier; warstwy odblokowania 3/3/4/3), Kurogane (Sygnalista, 3); areny: fale 7–12. Pula Orbis nie istnieje, więc frakcyjni wrogowie Orbis (Osłaniacz, Wzywacz, Dron-tarcza) trafili do Bulwaru. Dźwięk: reguły `enemy_telegraph` dla `shield`, `summon`, `deploy`. Debug: `?scene=arena&loadout=classic&debug=1`, `spawn warden|signaler|caller|engineer|shieldDrone`, zapytanie `enemyMoves` zwraca fazy wsparcia (`supportMoves.ts`). Testy: `tests/unit/supportZ15.test.ts`, `tests/unit/enemyModelsZ15.test.ts`.

### Ukrycie (B-Z17): kamuflaż, teleport, kopie

- **Cień** (`shade`, #8): Szturmowiec z blokiem `cloak` (`hiddenAlpha` 0,1, `revealS` 0,6, `hitRevealS` 1,5, `fadeInS`/`fadeOutS`, `stepM` 1,7). W ruchu widoczność ~0,1 z migotaniem krawędzi (`tuning.enemies.concealment.flickerHz/flickerDepth`); odsłania się w ostatnich `revealS` zapowiedzi, w ciosie i po trafieniu na `hitRevealS`. Co `stepM` drogi emituje `enemy_footstep` (dźwięk `enemyStep` przestrzenny + napis dla niesłyszących, bez nowego ustawienia). Ukryty: bez paska HP, znaczników percepcji i egzekucji, pomijany przez wspomaganie celowania pada (`snapshot.cloak.hidden`).
- **Mignięcie** (`blinker`, #47): Szturmowiec z blokiem `blink` (`cooldownS` 6, `windupS` 0,5, `goneS` 0,15, `behindM` 2,5, `minRangeM` 6, `gazeDot` 0,5). Gdy gracz patrzy albo dystans > `minRangeM`: zapowiedź z zakłóceniem obrazu i dźwiękiem z kierunku (`enemy_telegraph` `blink` z `point`), potem teleport za plecy gracza (`blinkArrive`, sygnał z tyłu i znacznik zagrożenia), a po `goneS` zwykły cios z zapowiedzią 0,35 s. Punkt lądowania sprawdza `landingFeet`: podłoga musi biec od gracza do punktu bez uskoku wyższego niż `landingRiseM` (0,45 m) i głębszego niż `landingProbeM`, linia nie może trafiać w ścianę, a w punkcie musi zmieścić się cała sylwetka. Stopy wroga stają na znalezionym podłożu, nie na wysokości gracza, więc na schodach i pochylniach nie utyka w stopniach i zawsze da się do niego dojść z ostrzem. Tej samej reguły używają właz Szczura i kopie Iluzjonisty. Kąty zapasowe z `landingAnglesDeg`; brak miejsca = zapowiedź przepada i próba wraca po `blinkRetryS`. Jest to odstępstwo od nawigacji: `EnemyDependencies` jej nie udostępnia.
- **Iluzjonista** (`illusionist`, #48): Strzelec z blokiem `decoys` (`decoyId` `illusionistDecoy`, `count` 2, `maxCopies` 2, `intervalS` 14, `radiusM` 2,4). Przy pierwszym kontakcie i co `intervalS` tworzy kopie, tasuje miejsca przez `Rng` (prawdziwy skacze na jedno z trzech). Kopia (`decoy: true`, `bossMinion`, 1 HP, `deathEvent: 'none'`): porusza się i strzela bez obrażeń, ginie od jednego trafienia, nie liczy się do fali, nagród, combo ani XP. Tylko prawdziwy ma plamę cienia pod nogami (`CloakView`), kopie są przezroczyste i bez cienia.
- Pule: Kurogane (brak puli Chóru; `shade` 3, `blinker` 4, `illusionist` 3 jako warstwy odblokowania), areny: fale 8, 10, 11, 12. Debug: `spawn shade|blinker|illusionist`, `enemyMoves` (`cloakMoves.ts`), `freeze`. Testy: `tests/unit/concealmentZ17.test.ts`, `tests/unit/enemyModelsZ17.test.ts`. Zrzuty: `tools/screens/z17Shots.mjs`.

### Maszyny (B-Z18): rój, pająk, mech-strażnik, wieżyczka laserowa

- **Rój** (`swarmNest` #41): sterownik bez ciała i widoku (`SwarmNest`), jeden wpis w fali. Tworzy 6–8 (`swarm.count`/`countMax`, losowane `Rng`) kul `swarmling` na pierścieniu `radiusM` 1,4; każda to osobny dron (`bossMinion`, 6 HP, pocisk 4, `drone.look: 'swarm'`). `SwarmCoordinator` pozwala atakować najwyżej `maxAttackers` (2) kulom naraz, reszta krąży (`engage` pyta o slot przez `swarm.begin`, `transition` i `dispose` go oddają). EMP (status `jammed`) zrzuca kulę do `swarmMember.fallToM` (`machine.downed`), po zakłóceniu wraca. Gniazdo emituje `enemy_killed` dopiero po śmierci ostatniej kuli; `threatCost` 3 dotyczy całej grupy. Nie jest rejestrowane w `DamageSystem` (brak HP), więc test `difficulty` je pomija.
- **Pająk** (`spider` #43): Strzelec z blokiem `hop` (`minRangeM` 4, `maxRangeM` 10, `windupS` 0,35, `airS` 0,5, `apexM` 1,3, `recoverS` 0,3, `intervalS` 3,5, `firstDelayS` 1,5). Z `reposition`/`cooldown` wybiera punkt (`pickHopPoint`: 16 kątów × 3 pierścienie, łuk bez przeszkód, faktyczna wysokość gruntu do 0,8 m od miejsca startu, ≥ 2,5 m od gracza, preferuje punkty za osłoną), przysiada (`enemy_telegraph` `heavy`), leci łukiem (`body.teleport`) i ląduje. Ruch raportowany jako `move` `hop` (`windup`/`air`/`recover`). Odwłok (sensor głowy ×1,8, trafienie liczone jak w głowę) to słaby punkt, korpus i nogi ×0,6 (`body.torsoMultiplier`).
- **Mech-strażnik** (`sentinelMech` #44, `elite`, `maxPerWave` 1): Strzelec 225 HP (górna granica, przy której przechodzi bramka `npm run balance`; Moc jest ~2,5× wolniejsza od ostrza) z blokiem `salwa` (3 rakiety co `spacingS` 0,45, co `everyS` 8, pierwsza po 4 s, zapowiedź 1 s z podniesieniem wyrzutni, wachlarz ±7°) i `radiators` (2 chłodnice na plecach, 40 HP, ×2,5; zniszczenie obu przegrzewa Mecha na 4 s: ogłuszenie, klęk i ×1,5 obrażeń). Chłodnice pozostają zniszczone po przegrzaniu. Słaby punkt rozstrzyga `RadiatorSet` po punkcie trafienia z `damage_dealt` (bez szkieletu), a `Gunner` odlicza HP chłodnic. Snapshot: `machine.radiators`.
- **Wieżyczka laserowa** (`laserTurret` #46, `beamTurret`): jezdna albo na stałym stanowisku, bez zdolności chwytania; w zapowiedzi i podczas wiązki stoi. Cykl: zapowiedź (`telegraphS` 0,8, cienka linia) → wiązka (`beam.onS` 4) → przegrzanie (`cooldownS` 2). Wiązka podąża za graczem z opóźnieniem `aimLagS` i prędkością ≤ `sweepDegS` (35°/s), na wysokości `heightM` 1,15 (promień 0,05), kończy się na przeszkodzie (raycast). Obrażenia co `tickS` 0,3 (okno nietykalności gracza), tylko przy styku z kapsułą (`beamHits`): kucnięcie i ślizg (kapsuła 1,0 m) i skok nad wiązką dają 0. Bez linii strzału nie zapala wiązki. Snapshot: `machine.beam`.
- Widoki z prymitywów w `machineViews.ts` (Pająk, Mech, Wieżyczka); zapytanie debug `enemyMoves` zwraca `machine` (`machineMoves.ts`: `warning`/`beam`/`overheat`, `salvo`/`radiators`, `downed`). Brak nowych zdarzeń i dźwięków (użyte `enemy_telegraph` `aim` i `heavy`).
- Pule: Bulwar (`swarmNest` 3, `spider` 4, `laserTurret` 4 oraz elita `sentinelMech` 5 jako warstwy odblokowania; Orbis nie ma puli), areny: fale 8–12. Planowanie fal z budżetu respektuje `maxPerWave`. Debug: `spawn swarm|spider|sentinelMech|laserTurret`, `enemyMoves`, `freeze`. Testy: `tests/unit/machinesZ18.test.ts`, `tests/unit/enemyModelsZ18.test.ts`. Zrzuty: `tools/screens/z18Shots.mjs`.

### Partia 6 (B-Z19): przyciąganie, unik, właz, fala, stożek ognia, sieć

Bloki Szturmowca (`pullFields`, `dodgeFields`, `burrowFields`, `shockwaveFields`; wróg ma najwyżej jedną mechanikę z całej rodziny `explode`/`leap`/`charge`/`blink`/`pull`/`dodge`/`burrow`/`shockwave`) i Strzelca (`coneFields`, `netFields`; wykluczają ładunki, skok, salwę i się nawzajem). Trwająca mechanika Szturmowca to `EnemySnapshot.move` (`kind` `pull`/`dodge`/`burrow`/`shockwave`, nowe fazy `hook`, `pull`, `dive`, `emerge`, `wave`, pola `hook` i `waveM`); stożek i sieć Strzelca to `EnemySnapshot.reach`. Logika w `assaulter.ts` (`tryStartPull`/`stepPull`, `watchDodge`/`stepDodge`, `watchBurrow`/`stepBurrow`, `tryStartWave`/`stepWave`) i `gunner.ts` (`fireCone`, `throwNet`, `stepNet`); funkcje czyste w `reachMoves.ts` (`inCone`, `inWaveBand`, `pickHatch`, `pickDodgeDir`), lot haka i sieci w `flight.ts` (`Flight`: tor deterministyczny bez Rapiera, trafienie = punkt toru w kapsule gracza + `hitRadiusM`, ściana i ziemia kończą lot), widoki w `reachView.ts`.

- **Kontrola gracza bez nowego API w `src/player/`:** `PlayerControl` (`playerControl.ts`, dostarczany przez `EnemyManager` jako `deps.control`) nakłada na `Stats` gracza modyfikator `moveSpeed` (`mult`, źródło `enemyControl:net|slow`) i sam odlicza czas, więc efekt przeżywa śmierć wroga. Sieć: mnożnik 0 przez `rootS`; strzelanie i cięcie działają, a `melee_swing` gracza zdejmuje sieć natychmiast. Spowolnienie: `slowScale` przez `slowS`. Przyciąganie haka idzie przez `physicsArena(...).moveTarget`, jak `push` Taran i bossa Linda. Nie blokuje skoku ani zrywu (ruch 0 obejmuje chód).
- **Łańcuchowiec** (`chainer`, #7, Bulwar): `pull` — z 6–12 m (celowanie, linia wolna) zapowiedź 0,7 s (czerwona linia do gracza, wirujący hak; `enemy_telegraph` `aim`); obrażenia ≥ `interruptFrac` 15% maxHP zebrane w zapowiedzi przerywają rzut (`recovery`, odnowienie 6 s). Hak 25 m/s (promień trafienia 0,45) zadaje 6 i przyciąga gracza do `pullToM` 2 m w `pullS` 0,4 s, po czym od razu zapowiedź ciosu 0,45 s.
- **Mnich Chóru** (`monk`, #9, Kurogane — brak puli Chóru): `dodge` — celownik gracza (poziomy kąt między kierunkiem patrzenia a wrogiem) w stożku 6° przez 0,15 s albo strzał (`weapon_fired`) w stożku 18° wywołuje zryw 2,5 m w `dodgeS` 0,22 s w wolną stronę (losowanie `Rng`, prześwit sprawdzany raycastem), potem `cooldownS` 3 s. Poza 3–25 m nie robi uników (pod ręką walczy wręcz). Body bez `locomotionScale`, żeby zryw nie rozpędzał się łagodnie.
- **Szczur tunelowy** (`tunnelRat`, #10, Bulwar): `burrow` — przy pierwszym kontakcie znika z miejsca spawnu i wychodzi z włazu 4–8 m od gracza (`pickHatch`: 16 kątów × 3 pierścienie, walidacja jak Mignięcie, `landingFeet`). Zapowiedź `warnS` 0,8 s: czerwony krąg i iskry na ziemi, dźwięk metalu (`enemy_telegraph` `hatch` z `point`, `telegraphHatch`, napis dla niesłyszących), pod ziemią jest niewidoczny i nietykalny (`invulnerable`, `cloak.alpha` 0), potem wynurza się 0,3 s. Po `hideAfterS` 10 s bez kontaktu (gracz dalej niż 3 m i brak trafień w którąkolwiek stronę) nurkuje 0,35 s i wychodzi gdzie indziej; brak poprawnego punktu = ponowna próba po `retryS`. Model ×0,5 (0,9 m).
- **Miażdżyciel** (`crusher`, #15, Kurogane): `shockwave` — w zasięgu 5 m zapowiedź 0,9 s (młot w górze, krąg zasięgu z narastającym wypełnieniem), potem pierścień rośnie `waveSpeedMS` 8 m/s do 5 m (pas 0,7 m, wysokość 0,4 m). Gracz, którego stopy są wyżej niż `heightM`, nie dostaje obrażeń; trafiony 20 + spowolnienie ×0,5 na 1,2 s. Zapowiedź nie jest przerywana strzałem (jak Taran), ciężki cios przerywa. HP 85 (górna granica bramki balansu).
- **Miotacz** (`flamer`, #25, Kurogane): `cone` — Strzelec; jego seria to tiki ognia (`burstCount` 6 co 0,3 s). Tik rani tylko w stożku 35° (`inCone`), do 7 m i z linią ognia, 5 obrażeń i status `burning` (istniejący, 4 co 0,5 s, 3 s). Widok: półprzezroczysty stożek świetlny i pula 36 cząstek ognia (`InstancedMesh`), kolor czerwono-pomarańczowy (dozwolony jako efekt wroga).
- **Łapacz** (`netter`, #49, Bulwar): `net` — Strzelec; zapowiedź 0,5 s (linia celownicza, cel zamrożony na ostatnie 0,25 s), sieć 18 m/s po łuku 1,2 m w zamrożony punkt (wyprzedzenia brak: uskok w bok ją ominie). Trafiony gracz traci ruch na 1,5 s; odnowienie 8 s (`cooldownS`).
- Dane liczbowe tylko w JSON; wspólne strojenie w `tuning.enemies.reach` (próbki włazu, wysokość wylotu haka, pula cząstek ognia). Trudność skaluje zapowiedzi (`windupS`, `warnS`) i odnowienia (`registry.ts`).
- Pule: Bulwar (`tunnelRat` 2, `chainer` 3, `netter` 4 jako warstwy odblokowania), Kurogane (`monk` 3, `flamer` 3, `crusher` 4), areny: fale 7–12. Debug: `spawn chainer|monk|tunnelRat|crusher|flamer|netter`, `enemyMoves` (ruchy Szturmowca przez `move` z pozycją `x`/`z`, Strzelcy przez `reachQuery.ts`: `flame`, `netWindup`, `netFlight`), `freeze`. Testy: `tests/unit/reachZ19.test.ts`, `tests/unit/enemyModelsZ19.test.ts`. Zrzuty: `tools/screens/z19Shots.mjs`.

### Partia 7 (B-Z20): rzut, bariera, oznaczenie, strefa bez mocy, pochłanianie, rozpad

Bloki Szturmowca: `throw` (`throwFields` = `grenadeFields` + `windupS`, `cooldownS`, `crateM`; w rodzinie `explode`/`leap`/`charge`/`blink`/`pull`/`dodge`/`burrow`/`shockwave`/`throw`), `nullZone`, `absorb`, `splitOnDeath` (tylko `assaulter` z `body`; mogą współistnieć z jedną mechaniką ruchu). Bloki Strzelca: `barrier`, `mark` (wykluczają się nawzajem oraz ładunki, stożek, sieć, skok, salwę i chłodnice). Snapshot: `EnemySnapshot.zone` (`ZoneSnapshot`: `barrier`, `laser`, `nullZone`, `absorb`); ruch `throw` i `release` idą jako `move`.

- **Kolos** (`colossus`, #17, Bulwar elita): `throw` — z 6–22 m zapowiedź `windupS` 1 s (bryła rośnie nad głową), potem `OrdnanceSystem.throwGrenade` ze skrzynią (`OrdnanceItem.crateM`, rysowana w `ordnanceView.ts` jako szary sześcian z czerwoną krawędzią zamiast kuli; w zapowiedzi `ZoneView` trzyma tę samą bryłę nad głową Kolosa, w układzie wroga): łuk (`apexM` 4), wybuch 28 w promieniu 2,5 m, `hp` 40 (można zestrzelić). Odnowienie 6 s (1 s po nieudanym rzucie). Body 2,6 m, `modelScale` 1,21 (model ok. 1,45× wyższy od Szturmowca).
- **Bastion** (`bastion`, #18): Strzelec. `Bastion` (`bastion.ts`): kinematyczny łuk z `segments` prostopadłościanów w grupie `BulletBlocker`, z filtrem tylko `PlayerProjectile` (wrogie pociski i linia wzroku wrogów przechodzą). Kolidery są włączone tylko, gdy gracz leży w wycinku `frontDeg` 110° przed Bastionem: z boku i od tyłu pociski przechodzą. Emiter (kula 0,45 m na plecach, 30 HP) rozstrzygany po punkcie trafienia z `damage_dealt` (bez szkieletu); zniszczony zdejmuje barierę na `downS` 8 s, potem emiter wraca z pełnym HP. Pozycja: `guardGoal` — `guardAllyM` przed najbliższym strzelcem w `allyRangeM` na linii strzelec–gracz; bez strzelców walczy jak Strzelec.
- **Znacznik** (`spotter`, #27): Strzelec bez pocisków. `MarkTracker` (`marking.ts`): w pasmie 10–20 m i z linią wzroku laser świeci (cienki, czerwony, grubnieje); po `lockS` 1,2 s ciągłego kontaktu nakłada status `spotted` (`damageTakenPerStack` 0,3: obrażenia ×1,3 przez `Stats`/`DamageSystem`) na `markS` 5 s, odświeżany co 0,5 s, póki kontakt trwa. Utrata kontaktu zeruje licznik; status wygasa sam w ciągu 5 s. HUD pokazuje znacznik „OZNACZONY”. Uwaga: ×1,3 obejmuje wszystkie obrażenia gracza (także środowiskowe).
- **Zagłuszacz** (`jammer`, #37): `nullZone` — kopuła `radiusM` 6 m, `heightM` 3 m wokół wroga; gracz w środku dostaje status `jammed` odświeżany co `refreshS`, a `PowerBase.use` już odmawia przy `jammed` (`power_denied`, HUD „ZAGŁUSZONE”) bez zużycia energii. Ogłuszony albo zagłuszony Zagłuszacz nie działa. Poza strefą moce działają.
- **Pochłaniacz** (`absorber`, #50): `absorb` — `AbsorbTank` (`absorb.ts`) jako strażnik `DamageSystem.addGuard`: pociski gracza (`absorbTags` `#gun`) dają mnożnik 0 i ładują zbiornik (`chargeCap` 60); trafienie ostrzem (`bladeTags` `#melee`) rani normalnie i rozładowuje. Po limicie lub `idleReleaseS` 2 s bez trafień zapowiedź `releaseWindupS` 0,5 s (`move` `release`, czerwony krąg) i wybuch `detonateBlast` w `radiusM` 3,5: `min(maxDamage 30, ładunek × damagePerCharge 0,5)`. Zabity w trakcie zapowiedzi wybucha.
- **Matka roju** (`broodMother`, #51): `splitOnDeath` — w pierwszym kroku po śmierci `deps.spawnEnemy` tworzy 3 Pełzacze w łuku 80° przed nią w promieniu 1,3 m (raycast przeciw ścianom; przy ścianie startują w jej miejscu). Powstają poza `WaveDirector`, więc nie liczą się do puli fali (jak drony Wzywacza); emitują `enemy_summoned`.
- Widoki: `zoneView.ts` (łukowa tarcza bariery: półprzezroczysty wycinek walca z shaderem — jaśniejsza krawędź Fresnela, heksy, linie skanu, rozbłysk w punkcie trafienia pocisku gracza (`world_hit` → `Bastion.flash` → `zone.barrier.hits`); emiter jako czerwone światło; laser, kopuła i krąg strefy, poświata zbiornika, krąg wybuchu, bryła Kolosa); wspólne strojenie wyglądu w `tuning.enemies.zone`. Liczby w JSON; trudność skaluje zapowiedzi i odnowienia (`registry.ts`).
- Pule: Bulwar (`bastion` 3, `broodMother` 3, `spotter` 4, `jammer` 4, `absorber` 4, elita `colossus` 5; Orbis, Helixa i Okazy nie mają własnych pul), areny: fale 7–12. Debug: `spawn colossus|bastion|spotter|jammer|absorber|broodMother`, `enemyMoves` (`zoneQuery.ts`: `barrier`, `barrierDown`, `emitter`, `laser`, `lock`, `nullZone`, `absorb`; rzut i wybuch jako `move`), `freeze`. Testy: `tests/unit/reachZ20.test.ts`, `tests/unit/enemyModelsZ20.test.ts`. Zrzuty: `tools/screens/z20Shots.mjs`.

## INFERNEX — ognisty wirus (boss4)

Boss runu na mapie `boss4`. Dane: `src/data/enemies/infernex.json` (2100 HP, 5,6 m/s, trzy fazy: 100/66/33%).
Bryła bakteriofaga (`src/render/infernexView.ts`, pozy w `infernexPose.ts`): kapsyd z płyt wokół płonącego rdzenia
z okiem, kurczliwy trzon z zębatych pierścieni, płyta podstawy z igłą i sześć nóg z IK, które stawiają kroki trójkami.
Główny motyw: **każde trafienie podpala** (status `burning`).

| Wzorzec  | Co robi                                                                                           | Kontra                        |
| -------- | ------------------------------------------------------------------------------------------------- | ----------------------------- |
| `fan`    | kule ognia krążą wokół głowy w zapowiedzi, potem salwa 3/5/7 wybuchających kul                    | boczny unik, osłona           |
| `charge` | zwija się w płonącą kulę, toczy i zostawia ślad ognia (`pool`); uderzenie w kolumnę ogłusza       | uskocz za wysoki heks         |
| `leap`   | skok z wbiciem igły, kałuża ognia w miejscu lądowania                                             | wyjdź z kręgu                 |
| `wave`   | wstrzyknięcie igły w podłogę, pierścień ognia                                                     | przeskocz                     |
| `sweep`  | strumień ognia obracany łukiem 150–230° (sektor pokazany w zapowiedzi); osłona zatrzymuje płomień | schowaj się za wysokim heksem |
| `swarm`  | zarodniki `infernexSpore` (kamikadze, wybuch podpala)                                             | zestrzel, zanim dolecą        |

Ogień na podłodze (`pool`) liczy boss (`stepPools`): podpala co `bossPoolTickS`, gdy stopy gracza są niżej niż
`bossPoolClearM` nad kałużą, więc skok go omija. Liczby w `tuning.enemies.bossPool*` i `bossJetHeightM`.

## Klingi Kręgu Echa

Kane, Twin i jego echo mają wspólny profil plazmy w `src/render/echoBlade.ts`. Czerwone ostrze tworzą dwa łuki połączone pod ostrym szpicem i pierścień nad rękojeścią. Kane zachowuje jedną klingę długości 1,15 m, Twin dwie po 0,75 m. Świetlny rdzeń, czerwona poświata i zewnętrzna otoczka podążają za gniazdami dłoni. Rzut Twin zachowuje czytelny obrys obracającego się krzyża. Weryfikacja w `?scene=room-test&room=boss5&debug=1` i `?scene=room-test&room=boss6&debug=1` z komendami `god`, `viewmodel off` oraz `boss pattern combo`.

## Wzorzec — Kane, zbuntowany Rezonant (boss5)

Boss mapy `boss5` (szczyt w Tatrach we mgle). Dane: `src/data/enemies/kane.json`, kwestie:
`src/data/ui/bossLines.pl.json` (`kane`), widok: `src/render/kaneView.ts`, model `enemy_kane.glb`
(`tools/blender/kane.py`, własne klipy `Kane_Combo`, `Kane_Dash`, `Kane_Guard`, `Kane_Cast`,
`Kane_Channel`, `Kane_Taunt`, `Kane_Vanish` obok klipów UAL). Nie wzywa sług. Test w 30 s:
`?scene=boss-test&boss=kane&debug=1` (albo arena `?scene=room-test&room=boss5&debug=1`), `god`,
`boss pattern combo|dash|blink|fan|push|sweep|wave|rain`, `boss phase 2|3`, `kill all`.
Zrzuty: `node tools/screens/kaneShots.mjs [katalog] [filtr] [zapytanie]`. Test: `boss5Kane.test.ts`.

Nowe wzorce `Boss` (wszystkie w stanie `swing`, snapshot `duel`):

- `combo` — seria cięć w łuku (`hits[].atS` od początku serii, wypad `lungeM` w `lungeS` przed
  cięciem). Zwykłe cięcia mają tylko `#melee`, więc da się je sparować blokiem; sparowane cięcie
  (`melee_parried`) ogłusza Kane'a na `tuning.enemies.kane.parryStunS` z mnożnikiem obrażeń.
  Ostatnie cięcie (`heavy`) to `#melee #heavy` i przewraca (`downS`).
- `dash` — `count` doskoków zygzakiem (`sideDeg` na przemian), ostatni prosto; każdy kończy się
  `stopM` przed celem i tnie po drodze (`#heavy`). W ruchu boss jest nietykalny.
- `blink` — znika (`boss_blink out`, nietykalny), po `vanishS` pojawia się `behindM` za celem (po
  stronie przeciwnej niż stał; przy ścianie z boku albo bliżej, `kane.blinkWallM`), po `strikeS`
  tnie w łuku (`#melee`, do sparowania).
- `rain` — kolce Rezonansu: `count` znaczników co `intervalS` w miejscu celu (pierwszy dokładnie,
  kolejne z rozrzutem `scatterM`), każdy uderza po `warnS` (`#power`, odrzut). Boss stoi i kanałuje —
  okno na obrażenia.
- `sweep` z `style: 'lightning'` — błyskawica Rezonansu obracana w łuku jak strumień ognia boss4;
  bez `burnS` nie podpala, tag `#power`. Skały i ściany zatrzymują wiązkę.
  Pozostałe: `fan` (czerwone ostrza Rezonansu `#power`, do odbicia ostrzem — `counterOnReflect`),
  `push`, `wave`.

Pola bossa: `deflect` — pocisk gracza trafiający z przodu (`frontDeg`) poza ciosem, ogłuszeniem i
przejściem fazy odbija się z szansą wg fazy (`chance[faza]`) w strzelca (`speedMult`,
`damageMult`, rozrzut `spreadDeg`); zdarzenie `boss_deflect`. Odbity pocisk liczy się jak pocisk
bossa: sparowany z powrotem rani go i otwiera kontrę. `evade` — w pościgu co `cooldownS` odskok w
bok o `distanceM` (`kane.evadeMinM`–`evadeMaxM` od celu), nietykalny. `lines` — kwestie:
zapowiedź po `kane.introLineS`, docinki co `intervalS`, reakcje na odbicie, przewrócenie gracza i
sparowanie (szanse w danych), kwestia przy każdej fazie i ostatnia przy śmierci; najkrótszy odstęp
`minGapS`. Zdarzenie `boss_line` czyta `BossBar` (napis nisko na środku ekranu, czas z
`tuning.vfx.bossLine*`). Kwestie są tylko napisami.
`deathStyle: 'vanish'` — Kane nie pada: klip `Kane_Vanish`, potem rozpływa się w czerwonym żarze
(`kane.vanishS`), ostrze gaśnie; ostatnia kwestia „Jeszcze się spotkamy, Rezonancie.”.
Liczby widoku: `tuning.render.kane`.

## Wzorzec — Twin, rozszczepiony Rezonant (boss6)

Boss mapy `boss6` (jaskinia z ukrytą bazą: komputery, skrzynie). Drugi zbuntowany Rezonant, po innej
stronie konfliktu niż Kurogane — nie wzywa sług. Walczy dwoma krótkimi ostrzami plazmowymi i potrafi
nagle rozdzielić się na dwie postacie. Dane: `src/data/enemies/twin.json` i `twin_echo.json`
(połowa), kwestie `bossLines.pl.json` (`twin`), widok `src/render/twinView.ts`, model
`enemy_twin.glb` (`tools/blender/twin.py`). Test w 30 s: `?scene=boss-test&boss=twin&debug=1`
(albo arena `?scene=room-test&room=boss6&debug=1`), `god`,
`boss pattern combo|dash|spin|throw|blink|split|swap`, `boss phase 2|3`, `kill all`.
Test: `boss6Twin.test.ts`.

Mechanika rozszczepienia:

- `split` — obok bossa (z boku, po stronie z większym wolnym miejscem, `sideM`, odstęp od ściany
  `tuning.enemies.twin.splitWallM`) pojawia się połowa: osobny `Boss` z danych `enemyId` z polem
  `echo`. Połowa nie ma paska bossa ani kwestii (bez `boss_spawned`), ma własne zdrowie, a część
  `echo.linkDamage` każdej rany przechodzi na Twina (tag `#echo_link`). Zdarzenie `boss_split`.
- Niezabita połowa wraca po `echoS` (`boss_merge`) i leczy Twina o `mergeHeal` swojego zdrowia —
  najwyżej do progu bieżącej fazy. Zabicie połowy wywołuje kwestię `echoLost`.
- Rozszczepienie nie zaczyna się, dopóki połowa żyje. Wejście w fazę z `split` od razu je wymusza
  („dzieli się nagle”). Śmierć Twina zabiera połowę (jak sługi).
- Ciosy Twina i połowy nie ranią siebie nawzajem.

Pozostałe nowe wzorce (stan `swing`, snapshot `duel`):

- `spin` — wir: boss sunie do celu (`speedMps`) i co `tickS` tnie dookoła w `radiusM`; ostatnie
  cięcie `#heavy` przewraca.
- `throw` — `count` ostrzy rzuconych jak bumerang (`#power #blade_throw`) do `rangeM` albo ściany;
  potem wracają do dłoni bossa (`twin.throwReturnSpeedMult`). Odbite ostrze rani bossa.
- `swap` — boss znika i po `vanishS` zamienia się miejscami z połową (bez połowy wraca w miejscu),
  po `strikeS` tnie w łuku (`#melee`, do sparowania).
  Wspólne z Kane'em: `combo` (4 cięcia), `dash`, `blink`, `deflect`, `evade`, `lines`,
  `deathStyle: 'vanish'` (połowa rozpada się w `twin.echoVanishS`).

## Cechy elit nad głową

`EnemyManager.traits` przechowuje stan [cech elit](eliteTraits.md), także odliczanie po śmierci. Krok korzysta z czasu symulacji. `despawnAll` usuwa efekty i ochronę Dowódcy. Osłona fazowa używa `SupportHub` z właścicielem jako celem, a jej pęknięcie nakłada status stunned. Przetaktowanie korzysta z moveSpeed i attackSpeed. Dowódca nakłada damageTaken na sojuszników. Pasek rysuje podwójny romb i jeden wiersz znaków z nazwami, minimapa stosuje symbol elity. Obrys i grubość linii reguluje `tuning.enemies.traits`.
