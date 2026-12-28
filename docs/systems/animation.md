# Podgląd animacji wrogów

Uruchom `npm run dev` i otwórz [chód w lewo](http://127.0.0.1:5173/?scene=anim-test&debug=1&enemy=trooper&case=walk-l&cam=three&light=studio&auto=1).
Linie na podłodze są co 0,5 m. Podczas podporu sprawdź, czy but pozostaje przy tej samej linii. Dla ruchu bocznego najlepiej widać to z przodu albo pod kątem.

## Sterowanie

- `enemy` wskazuje identyfikator definicji. Domyślne `trooper` jest lokalnym aliasem `assaulter` (model `enemy_trooper`). Przypadki `run-rifle` i `aim-fire-reload` domyślnie wybierają `gunner`. Drugi zapewnia czas na pełne przeładowanie.
- `cam` ustawia stały kierunek obserwacji względem startu. Dostępne są `front`, `side`, `back`, `three` (domyślnie) i `player` (bazowo 6 m, na wysokości oczu gracza). Kamera podąża za wrogiem. Odległość i wysokość celu uwzględniają `boss.modelScale ?? modelScale ?? 1`. Przy długim ostrzu lub młocie kamera odsuwa się o dodatkowe 25% przy stałym polu widzenia.
- `light=studio` daje jasne tło. `light=game` używa tła i świateł sceny `ai-test`. `light=noir` zostawia te światła w ciemnym otoczeniu, do oceny smug i zapowiedzi.
- `case` domyślnie wybiera `idle`. Bez `auto=1` scena czeka na komendy i zatrzymuje się na ostatniej klatce. Tryb automatyczny powtarza przypadek.
- W trybie debug konsola strony udostępnia poniższe polecenia. Klatka 0 jest pierwszą pozą. Krok trwa 1/60 s.

```js
const api = window.__neoryder;
api.command('anim list');
api.command('anim restart');
api.command('anim step 15');
api.query('animLength');
api.query('animFeet');
```

## Przypadki

Funkcja `previewCases` w `src/scenes/animTest.ts` łączy serię bazową `animationCases` z próbami biblioteki ruchów. Faza określa stan, czas w sekundach i opcjonalnie kierunek ruchu w stopniach. Kolejne snapshoty dostaje `createEnemyView`. Scena nie uruchamia logiki podejmowania decyzji przez wroga.

| Grupa           | Identyfikatory                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Ruch            | `idle`, `walk-f`, `walk-b`, `walk-l`, `walk-r`, `walk-diag`, `run`, `run-rifle`, `run-f`, `run-b`, `run-l`, `run-r`, `start-stop`, `turn-90` |
| Walka           | `aim`, `aim-walk-l`, `aim-walk-b`, `aim-up`, `aim-down`, `burst`, `melee`, `cover-low`                                                       |
| Trafienia       | `hit-chest-f`, `hit-chest-b`, `hit-chest-l`, `hit-chest-r`, `hit-head`, `hit-leg-l`, `hit-leg-r`                                             |
| Biblioteka      | `melee-1` (z prawej), `melee-2` (z lewej), `melee-3` (z góry), `melee-4` (od dołu), `melee-combo`, `aim-fire-reload`                         |
| Utrata kontroli | `stun`, `stun-b`, `stun-f`, `stun-l`, `stun-r`, `knockdown`, `death-f`, `death-b`, `death-l`, `death-r`, `death-head`                        |

Przód to +Z, lewo postaci to +X. W `hit-chest-*` litera wskazuje stronę strzelca. W `stun-*` i `death-*` oznacza kierunek ruchu ciała. Przykładowo `death-b` pokazuje upadek w tył po trafieniu z przodu. Lokalny `EventBus` wysyła `damage_dealt` oraz przy śmierci `enemy_killed`. Osłona używa faz `cover` bez zasłaniania nóg geometrią.

## Ruchy przeciwników

Sprawdź [trzy ciosy](http://127.0.0.1:5173/?scene=anim-test&debug=1&enemy=trooper&case=melee-combo&cam=side&auto=1), [serię z przeładowaniem](http://127.0.0.1:5173/?scene=anim-test&debug=1&enemy=gunner&case=aim-fire-reload&cam=three&auto=1) i [trafienie w głowę](http://127.0.0.1:5173/?scene=anim-test&debug=1&enemy=trooper&case=death-head&auto=1). Obserwuj położenie broni w dłoni, zmianę podporu przy ciosie i moment opuszczenia lufy. Wypad z ruchem kontrolera sprawdza osobny test GLB.

Zestaw wybiera `motionSet` w `src/enemies/animation/motionSet.ts`. Własne widoki bossów zachowują swój repertuar. Wzorzec (`paragon`) i Egzekutor dzielą model. Definicja Wzorca wybiera zestaw `boss` z własną gotowością `Paragon_Ready_Loop`. Korekta `hand_R` działa na klonie, a lewa broń Tancerza zostaje na kości dłoni.

| Zestaw         | Modele i zachowanie                                                                                                                                          | Próba w `anim-test`                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `melee`        | Cztery kierunki. Egzekutor zaczyna w `Boss_Ready_Loop`.                                                                                                      | `enemy=executor&case=melee-combo`                                                                                                    |
| `hammer`       | Miażdżyciel utrzymuje chwyt w biegu. Sweep i Slam na zmianę. Fala zawsze używa Slam.                                                                         | `enemy=crusher&case=special`                                                                                                         |
| `twin`         | Cross, SlashR, Open, SlashL, Rising                                                                                                                          | `enemy=bladeDancer&case=melee-5`                                                                                                     |
| `shield`       | Tarczownik i Karapaks. Bash, Strike, Bash. Prześwity kontroluje widok po aktualizacji HeldShield.                                                            | `enemy=shielder&case=melee-combo`                                                                                                    |
| `support`      | Przyzwanie, leczenie lub osłona sojusznika, budowa wieżyczki, rzut mgły. Budowa zaczyna się od `Support_Kneel` (0,55 s), a kończy tym samym klipem od końca. | `caller` z `support-call`, `helixMedic` lub `warden` z `support-channel`, `engineer` z `support-build`, `poisoner` z `support-throw` |
| `rifle`        | Strzelcy, dowódca i dyrektor Orbis. Bieg korzysta z fazy nóg. Wychylenie i powrót korzystają z `cover.phaseT`.                                               | `enemy=sniper&case=cover-peek`, `enemy=gunner&case=run-rifle`                                                                        |
| `pistols`      | Rewolwerowiec celuje oboma przedramionami. Strzały z obu luf na zmianę.                                                                                      | `case=pistols`                                                                                                                       |
| `boss`, `cast` | Szef ochrony używa klipów Boss, Wzorzec własnych ciosów Paragon. Lind podtrzymuje barierę do opuszczenia tarczy.                                             | `enemy=securityChief&case=boss-slam`, `enemy=lind&case=boss-barrier`                                                                 |

Przypadki `boss-idle` i `boss-<kind>` obejmują wzorce z definicji, np. `boss-gridHack`. Pole `attackAnimations` wskazuje klip. Granice `impact` i `end` w definicji opisują stare segmenty. Wzorce Orbisa `fan` i `laser` mają w danych klipy `Rifle_Fan` i `Rifle_Laser`, a Wzorzec `Paragon_Fan` i `Paragon_Slam`. Dozwolone nazwy wylicza `bossAttackAnimationSchema`.

**Boss zadaje obrażenia na końcu telegrafu**, przy wejściu w `swing`, a zwykły wróg na końcu `swing`. Dlatego w klipach bossów znacznik `windup` stoi w chwili kontaktu lub strzału, a `impact` tuż za nią (dobicie albo szczyt odrzutu). Fala Miażdżyciela wychodzi z końcem zapowiedzi, więc młot opada w jej ostatnich `swingActiveS` sekundach. Bossowie zachowują własne zakończenie walki.

Przypadek `special` czyta fazy `move`. Działa dla `leaper`, `ram`, `colossus`, `chainer`, `bomber` i `crusher`. Doskok bierze wysokość z symulacji. Przy szarży kadencja rośnie do 160% naturalnego tempa biegu. Dalszy wzrost prędkości wydłuża krok. Ściana kończy szarżę zatoczeniem w tył. Pola `heading`, `finishedMove`, `targetDistanceM`, `aimPitch`, `burstAgeS` i `supportActionS` opisano w [kontrakcie snapshotu](../api.md#dane-pozy-przeciwnika-a4).

W `alert` strzelec i szturmowiec zaczynają od 0,6 s warty (klatki 0–35). Gest z warty obejmuje cały klip z metadanych (0,6 s, klatki 36–71). Od klatki 72 wróg przyjmuje postawę gotowości. Jeśli zauważa cel w gotowości, zaczyna gest od 0,09 s z przenikaniem 0,08 s. W grze `watchMotions` reaguje na uzyskanie kontaktu wzrokowego w stanie alarmu. Po geście aktywna percepcja nadal wyklucza powrót na wartę. Długość warty zależy od sytuacji. Kolejna reakcja wymaga odzyskania kontaktu i upływu 6 s. `taunt` odtwarza gest po przejściu w `rushing` powyżej 5 m. `shaken` łączy przygięty krok i pozę rąk z przenikaniem 0,2 s. Zapowiedź ataku ma pierwszeństwo. Widok lokalnie sumuje impulsy w kroku 1/120 s. Opóźnienie głowy jest kwantowane do tego kroku. Sprawdź `flinch-leg`, `flinch-shoulder`, `flinch-head` i `flinch-burst` (sześć trafień w odstępie 0,09 s zaokrąglonym do klatek 60 Hz). Blok pobudza lewą rękę prowadzącą tarczę.

Widok i strefy korzystają z zegara `MotionSample`. Ułamki `windup` i `impact` odnoszą się do rzeczywistej długości GLB. Trzy fazy ciosu używają jednej akcji. W pierwszej klatce `recovery` koniec broni względem bioder ma być najwyżej 3 cm od pozy z klipu. Test ciągłości odejmuje ruch samego klipu. Wypad blokuje przednią stopę w świecie w granicach zasięgu nogi. Chód kierunkowy i korekty celowania nakładają się na pozę z biblioteki. Parametry są w panelu `enemies.enemyMotions`.

### Bieg i reakcje na trafienia

Porównaj [bieg strzelca](http://127.0.0.1:5173/?scene=anim-test&case=run-rifle&cam=side&auto=1) i [bieg szturmowca](http://127.0.0.1:5173/?scene=anim-test&case=run&cam=side&auto=1). Obie próby trwają 2 s przy `moveSpeed`. Kamera jedzie z postacią.

- `advanceGait` w kroku symulacji sumuje przyrosty drogi podzielone przez bieżącą długość cyklu. `EnemyBody` i podgląd zapisują narastającą fazę `gaitPhase` w snapshocie. `Motion` interpoluje ją przed zawinięciem do zakresu 0–1. Waga `jog` łączy chód z biegiem. Pełny cykl biegu ma długość `max(Walk_Loop, speed / runCadenceHz)` w metrach, czyli przy 1,54 Hz przypadają 3,08 kroku/s powyżej dolnego ograniczenia. Mały wróg może mieć własną kadencję w `animation.runCadenceHz` (Szczur tunelowy 3,4 Hz): przy wspólnej jego krok byłby dłuższy, niż sięgają nogi. Skrócenie wymachu w bok i w tył zachowuje kadencję. Szarża nadal korzysta z osobnego zegara A6.
- Po odbiciu pięta idzie w górę, a kostki osiągają największy rozstaw podczas lotu. Miednica obniża się nad nogą podporową i podąża za wykrokiem. Udział każdej nogi w tym obniżaniu (`runSupport`) zmienia się płynnie przez cały cykl: stopa zakroczna oddaje zasięg uniesieniem pięty (`runHeelOffDeg`, `runHeelOffShare`), a miednica schodzi do lądowania już w drugiej części lotu (`runDescentFrom`, `runLandingPull`). Krok liczy się w skali kości (`bodyScale`), nie `modelScale`, dlatego stopy dużych wrogów nie ślizgają się po ziemi. Kręgosłup kontruje obrót przed korektą lufy. Przy ruszaniu z postoju IK po przenikaniu klipów wykorzystuje ostatnie pozycje stóp w świecie. Krok zaczyna się i kończy w rozstawie stóp z bieżącego klipu postawy (`isStance`: `*_Idle_Loop`, `*_Ready_Loop`), a ta sama pętla postawy zaczęta od nowa po zmianie stanu przenika przez `guardFadeS`.
- `EnemyFlinch` sumuje impulsy tłumionej sprężyny. Pojedynczy impuls w tułów obraca go do 32°, seria do 38°. Głowa ma własny opóźniony impuls. Przesunięcie bioder do 9 cm i obniżenie do 8 cm poprzedzają rozwiązanie nóg. Trafienie nogi przechyla miednicę w jej stronę. Kolos zachowuje mnożnik 0,55, Miażdżyciel zwykłą wagę. Ograniczenie ruchu stosuje mnożnik 0,45. Po 0,4 s od ostatniego impulsu sprężyna wraca do spoczynku. Reakcje nie zmieniają stref trafień.
- W `case=hit-head` pojedyncze trafienie zwykłego humanoida odchyla głowę w kierunku strzału o 36° w 0,042 s. Tułów zaczyna ruch po 0,042 s, dochodzi do 26°, a biodra cofają się o 9,5 cm przy stojących stopach. Całość trwa ok. 0,35 s. Barki opuszczają broń, głowa wraca z jednym wychyleniem o 7° w drugą stronę. Kolejne trafienia w trwającej serii korzystają ze sprężyny. Parametry są w `enemies.enemyMotions.headshot`.
- **Krok łapiący równowagę** (`enemies.enemyMotions.catchStep`): gdy trafienia zepchną biodra o ponad 6 cm, stopa bliższa kierunku upadku odrywa się, ląduje 27 cm dalej, biodra idą za nią, a po chwili wraca na miejsce. Druga stopa stoi. Krok działa tylko w `idle`, `chase` i `reposition`, jest krótszy u ciężkich (60%) i bossów (70%), maleje przy ograniczeniu ruchu i nie wpływa na symulację ani na strefy trafień.
- **Własne ciosy kolosa i egzekutora** (`variants` w `motionSet.ts`): kolos bije kolejno zamachem od bioder (`Giant_Haymaker`), miażdżącym ciosem bokiem (`Giant_Smash`) i dobiciem obiema pięściami (`Giant_Slam`), egzekutor ścięciem z wykrokiem prawej nogi (`Execute_Cleave`), poziomą kosą (`Execute_Reap`) i wspólnym ciosem znad głowy. Czasy zapowiedzi, uderzenia i zejścia nadal pochodzą z danych wroga.
- **Ostry odrzut ciężkiej broni:** `Launcher_Fire` (snajper, strzelba, wyrzutnie) wchodzi bez przenikania i zaczyna się od nowa przy każdym strzale, tak samo jak `Rifle_Fire`. Szczyt podrzutu wypada w 2.–3. klatce.
- **Półkrok po ciężkim strzale** (`catchStep.recoilScale`): snajper, strzelba i wyrzutnie cofają jedną stopę po strzale. Przy osłonie nie, bo tam nogi prowadzi klęk.
- **Tarcza przy dłoni:** `ShieldBodyClearance` wypycha tarczę przed ciało, więc w ciosach tarczownika lewa ręka musi iść do przodu razem z nią. Odstęp dłoni od tarczy pilnuje test w `animRun.test.ts`.
- **Wychylanie zza osłony** używa `Rifle_Cover_Raise` (z pozycji za osłoną prosto na cel, od końca przy chowaniu), a nie `Rifle_Raise`, który zaczyna się w zwykłej gotowości z lufą w dole.
- Trzymane zamachy (`Motion.straining` w `anim_kit.py`) dokręcają tułów i obniżają biodra aż do uwolnienia ciosu, więc zapowiedź nie zamiera.
- Sprawdź `case=hit-chest-f` i `case=flinch-burst` dla `securityChief`, `orbisDirector`, `paragon` i `lind`. Trafienia w górę ciała korzystają z `bossFlinch` (0,66), częstotliwości 3,3 Hz i osobnych wzmocnień głowy i barku. Przedramię kompensuje ruch barku, żeby utrzymać kierunek broni. Reakcja nakłada się po przenikaniu klipów. W zapowiedzi ma 60% wagi, w `swing` znika. Trafienie nogi zachowuje ciężką wagę.
- W `enemy=helixMedic&case=support-channel` cel znajduje się w punkcie (1,5 m, 1,2 m, 4 m). Po obliczeniu pozy GLB `EnemyView` przekazuje pozycję `DEF-handR` w przestrzeni korzenia. `HealBeamView` interpoluje cel i ustawia puls, szerokość, krycie i zwężenie obu warstw (`healWidth`, `healOpacity`, `healTaper`). Przy braku szkieletu zostaje emiter na plecaku.

### Skrzynia, hak i szarża

Wybierz `case=special&cam=side` i zmieniaj parametr `enemy`.

- `colossus` chwyta tylną krawędź skrzyni. Widok raz wyznacza minimum wysokości środka dłoni z części `windup` klipu `Throw_Crate` na osobnej kopii modelu. Do chwytu skrzynia stoi nieruchomo w świecie. Jeśli Kolos obraca się do celu, widok przewiduje miejsce chwytu z bieżącego tempa obrotu i wygładzania korzenia. Po chwycie kierunek linii dłoni ustala obrót w poziomie, a wysokość i cofnięcie dłoni przenoszą podparcie pod spód. W ostatnich 0,1 s skrzynia zbliża się do wylotu po łuku wokół dłoni. W grze po zapowiedzi rysuje ją `OrdnanceView`. Sam podgląd pokazuje wyłącznie ruch postaci i trzymaną skrzynię.
- `chainer` prowadzi linię celowania i łańcuch od `DEF-handR`. W zapowiedzi świeci `baton_tip`. Na czas lotu i przyciągania węzeł `baton` znika, a grot podąża za `move.hook`. Podgląd odtwarza lot do minimalnego zasięgu i powrót do `pullToM`.
- `ram` zachowuje kadencję i czas podporu. Podczas lotu stopa najpierw cofa się z uniesioną piętą, potem wyprzedza biodro i wraca do prędkości kontaktu. Parametry `chargeArc`, `chargeLiftM`, `chargeHeelDeg`, `chargeHipsM` i `chargeBobM` są w `enemies.directionalGait`. Test `animSpecial.test.ts` mierzy podeszwy tak samo jak `animFeet` i sprawdza prędkości na obu granicach podporu.

### Warta, pistolety i klęk

W [próbie warty](http://127.0.0.1:5173/?scene=anim-test&case=guard&enemy=trooper&auto=1) wróg stoi, patroluje i znów się zatrzymuje. Przed alarmem (`unaware`, `suspicious`) lub w `idle` bez celu używa `Melee_Idle_Loop` albo `Rifle_Idle_Loop`. Faza zależy od identyfikatora. W marszu nogi przejmują krok kierunkowy. Wyjście do gotowości trwa 0,25 s. Gest alarmu ma pierwszeństwo. Bossowie i wsparcie zachowują własne pozy.

[Próba rewolwerowca](http://127.0.0.1:5173/?scene=anim-test&case=pistols&cam=three&auto=1) korzysta z faz `aim-fire-reload`. W walce i podczas ruchu obowiązuje `Pistols_Ready_Loop`. Zapowiedź odtwarza `Pistols_Raise` i `Pistols_Aim_Loop`. Każde wyzerowanie `shotTimeS` rozpoczyna `Pistols_Fire` albo, gdy `shotLeft`, `Pistols_Fire_L` (0,28 s): strzały idą na zmianę z obu luf (`muzzle`, `muzzleLeft`), a podrzut ma tylko ta, która wystrzeliła. Po ostatnim odrzucie powrót do gotowości trwa 0,2 s. Lewy chwyt jest lustrzanym odbiciem prawego. `node tools/enemies/measureMuzzles.mjs` mierzy prawy wylot w pierwszej klatce celowania. Zatoczenia i śmierć korzystają z `Stagger_*` i `Death_*`.

W [próbie klęku](http://127.0.0.1:5173/?scene=anim-test&case=cover-peek&enemy=sniper&cam=side&auto=1) sprawdź zejście po dobiegu, wychylenie i powrót. Przedni but spoczywa płasko, tylny opiera się na czubku. Po przenikaniu klipów widok rozwiązuje pozycje kolan i kostek z długości kości w skali modelu. Parametry `enemies.cover.poseKneeM`, `poseHeelDeg` i `poseToeM` określają wysokość tylnego kolana, kąt uniesienia pięty i odległość czubka buta od kostki w poziomie przy płaskim podparciu.

### Smuga broni białej

Ślad pojawia się w ostatnich 25% zamachu i podczas `swing`. Sprawdź `enemy=bladeDancer&case=melee-1` (dwa ostrza), `enemy=shielder&case=melee-combo` (tylko Strike) oraz `enemy=paragon` z `boss-slam`, `boss-fan` i `boss-laser` (laser bez śladu). Widok pobiera próbki po ustawieniu pozy. Czas życia wynosi 0,11 s czasu renderu z pominięciem pauzy. Śmierć, ogłuszenie, ukrycie i przeskok powyżej 1,5 m czyszczą ślad. Panel `enemies.enemyMotions.trail` udostępnia `lifeS`, `opacity` i `innerFrac`. Ograniczenie ruchu lub wyłączenie błysków zmniejsza krycie o połowę.

### Przeładowanie

W `case=aim-fire-reload` sprawdź lewą dłoń z kamerą `three` i `side`. Podgląd śrutówki rezerwuje również czas na odrzut. W grze nadal decyduje dostępne okno odnowienia.

- `ReloadProp` tworzy jedną siatkę na `DEF-handL` przy pierwszym przeładowaniu. Okna z `enemies.enemyMotions.reload` używają sekund klipu `MotionSample`. Koniec okna jest pierwszą chwilą bez przedmiotu. Przerwanie klipu natychmiast przywraca pełną broń.
- W `Rifle_Reload` stary magazynek widać od 0,30 do 0,46 s, nowy od 0,52 do 0,80 s. W czasie wymiany `gunner` i `sniper` używają kopii ramy bez wbudowanego magazynka. Dłoń prowadzi w osi gniazda sam klip (kanał `well` w `anim_kit.py`: waga i wysunięcie magazynka), kod tylko przyczepia rekwizyt. Dłoń trzyma dolną połowę jasnego magazynka, bo ciemny i schowany w chwycie ginął w obrysie rękawicy. Po zmianie GLB sprawdź w `reloadProp.test.ts` liczbę trójkątów ramy, kierunek wbicia względem broni i położenie końca magazynka. Śrutówka używa dwóch nabojów. Rewolwerowiec nie ma rekwizytu.
- W `Launcher_Reload` od 0,72 do 1,62 s rakietnik trzyma rakietę, grenadier i moździerz granat, a sieciarz kanister. Od 1,40 s pocisk przechodzi z chwytu na oś lufy. Dłuższy zasięg ramienia rakietnika utrzymuje rakietę nad wyrzutnią przy podnoszeniu.

### Pozostałe klipy i strefy

Strzelec podnosi karabin w najwyżej 60% zapowiedzi. Ostatni strzał może przypaść na początek `cooldown`. Po 0,15 s rozpoczyna przeładowanie, jeżeli w całym oknie mieści się również klip 1,30 s i zapas 0,10 s. Przy krótszej przerwie trzyma cel. Rakietnik, grenadier, moździerz, sieciarz, snajper i strzelec ze śrutówką kończą najpierw `Launcher_Fire` (0,46 s, śrutówka raz na serię). Rakietnik, grenadier, moździerz i sieciarz przeładowują wyrzutnię od pozy celowania przez 2,4 s. Przy pełnym odrzucie wymaga to 2,96 s odnowienia wraz z zapasem. Krótsze okno, brak klipu, snajper i śrutówka kierują do `Rifle_Reload` pod warunkiem, że również ten klip mieści się w oknie.

W `case=knockdown` wróg przechodzi z gotowości do powalenia i wraca do gardy. Zestaw `rifle` używa `Rifle_Knockdown`, pozostałe zestawy używają `Knockdown`. Klip trwa tyle co `stunDuration`. Obrót w kierunku przeciwnym do odrzutu kończy się przy kontakcie pleców z ziemią (0,34 s klipu, pył i iskry). Powrót zaczyna się w 0,72 s. W czasie powalenia wyłączone są warstwy nóg, celowania i osłony. Kolejne trafienia obracają tułów, głowę i ramiona z wagą 0,4. Korekta wysokości ogólnego klipu uwzględnia poziom bioder w gardzie, a obrót lewego przedramienia chroni palce przy podparciu. Strefy korzystają z tego samego zegara i obrotu. Przy podłożu promienie kapsuł maleją, żeby ich osie zostały przy kościach. Modele bez klipu zachowują proceduralny upadek i kip-up.

Humanoidy z klipem śmierci odtwarzają pełny upadek przez `enemies.deathCollapseClipS` (0,52 s), także medyk i wsparcie. Chimera pada własnym klipem `Death` przez `enemies.chimeraDeathClipS` (0,95 s). Czas wybiera `deathDuration` z definicji wroga; rozpad pyta o nią `motionOwner`. Szef ochrony, Paragon, Dyrektor i Dowódca Orbis mają `Death_Boss` / `Rifle_Death_Boss` (`enemies.bossDeathClipS`, 1,6 s): szarpnięcie, kolana, chwila zawieszenia z uniesioną głową i upadek na twarz. Padają w miejscu, bez przesuwania ciała (`deathSlide`), a rozpad przypada pod koniec efektów śmierci (`vfx.bossDeathFxS`). Drony, bossowie z własnym finałem (`deathStyle`) i modele bez klipu zachowują `enemies.deathCollapseS` (0,34 s). Karabin nie wchodzi w podłogę: kanał `floor` w `anim_kit.py` trzyma chwyt i czubek lufy nad posadzką. Collidery znikają w chwili śmierci, a ciało usuwa się krok po końcu upadku, nie wcześniej niż po `corpseS`. Przenikanie trwa 0,03 s. Ramiona zachowują bezwładność, żeby przy przejściu z niskiego chwytu uniknąć skoku broni. Strzelcy mają własne `Rifle_Death_*`. Końcowe odłamki korzystają z głowy i środka odcinka miednica–klatka z końca wypieku po obrocie, skalowaniu i przesunięciu. Dla bryły bez klipu pozostaje wzór przechyłu. Egzekucja usuwa kolizje od razu. Przez kontakt i przytrzymanie widoczna pozostaje sylwetka bez przesunięcia, z obrotem najwyżej o 25°. Pchnięcie i nożyce używają Stagger_B, cięcie szyi Hit_Head lub Death_Drop, uderzenie z góry klatki Knockdown przy 0,48 s, inne ruchy początku klipu śmierci. Bez klipu pozostaje przechył proceduralny. Wieżyczki i bossowie zachowują własne zakończenia.

Snapshot AI nie przenosi licznika ciosów, czasu zmodyfikowanej zapowiedzi i ogłuszenia, kierunku ostatniego trafienia ani flagi trafienia w głowę. Dla stabilnego obiektu `enemy.current` kontekst zdarzeń przechowuje te dane w `WeakMap`. Kopia snapshotu bez kontekstu korzysta z wartości definicji, domyślnego ciosu i kierunku B dla ogłuszenia. Prywatny mnożnik przerwy strzelca pozostaje niedostępny. Decyzja o przeładowaniu uwzględnia rolę i tempo ataku przy zapowiedzi. Zmiana stanu AI przerywa klip.

Polecenie `node tools/hitboxes/bake.mjs --motions-only` odtwarza wspólne strefy na szkielecie `enemy_trooper` z częstotliwością 30 Hz. Brak próbki klipu z zestawu zgłasza błąd. Wypiek obejmuje wszystkie klipy z zestawu. W ruchu kierunkowym biodra pochodzą z wypieku chodu i biegu z korektą przeniesienia ciężaru. Strefy nóg korzystają z fazy symulacji, rzeczywistej prędkości, długości cyklu i kierunku wymachu. Histereza kierunku zapobiega ciągłemu przełączaniu przy cofaniu. Starsze snapshoty bez `gaitPhase` zachowują przeliczanie dystansu. Dźwięki `enemy_footstep` Cienia zależą od `cloak.stepM` w symulacji. Przy gwałtownej zmianie kierunku lub prędkości widok dodatkowo wygładza obrót i zmianę podporu. Parametry chodu znajdują się w `enemies.directionalGait`.

### Rozpad w podglądzie

W `death-f`, `death-b`, `death-l`, `death-r` i `death-head` trafienie następuje w klatce 0. Przypadek obejmuje upadek zaokrąglony w górę do pełnej klatki i 30 klatek odłamków. Dla szturmowca porównaj klatki 31 i 32 poleceniami `anim step 31` i `anim step 1`. Zniknięcie ciała i właściwy rozpad przypadają na tę samą klatkę. Bossowie z `deathStyle: collapse` zachowują ciało.

Każde ujęcie ma własne `EnemyShatter`, `DebrisSystem` i `DebrisRenderer`. Krok podglądu przesuwa odłamki o 1/60 s, również przy skoku o wiele klatek. Sam render kamery nie przesuwa czasu. Restart zwalnia poprzednią pulę i odtwarza ten sam rozrzut.

## Nagrywanie

```powershell
node tools/anim/record.mjs --enemy trooper --cases walk-l,walk-b --cams side,three --out "$env:TEMP\neoryder-anim" --feet
```

Skrypt wymaga Chromium z Playwright i ffmpeg w PATH. Domyślnie uruchamia lokalny serwer Vite na wolnym porcie. Z `--url http://127.0.0.1:5173` korzysta z istniejącego serwera. Opcje `--fps` (1–60, domyślnie 30) i `--light` (domyślnie `studio`) dotyczą całej serii. Nazwy plików mają postać `<enemy>_<case>_<cam>`. Kolejne nagranie w tym samym katalogu nadpisuje pliki o tej samej nazwie.

Film MP4 ma 640×720 pikseli. Arkusz PNG pokazuje 12 próbek w układzie 6×2 z numerami klatek symulacji i czasem w sekundach. Skrypt zaokrągla czas próbkowania do najbliższego kroku. Przy mniej niż 12 klatkach filmu arkusz powtarza próbki.

### Pomiary

`--feet` zapisuje tablicę JSON z wynikiem `animFeet` dla każdej klatki filmu. `frame` i `timeS` odpowiadają podpisom na arkuszu. `bones` zawiera pozycje światowe sześciu kości w metrach. `height` to najmniejsza współrzędna Y wierzchołków przypisanych w co najmniej 50% do stopy i palców. Brak danych daje `null`. W `actions` są nazwy i efektywne wagi aktywnych akcji, o ile widok udostępnia ich mapę. Ruch proceduralny nie ma własnej wagi miksera.

- Podpór to co najmniej dwie kolejne próbki z podeszwą najwyżej 3 mm nad podłogą. Ślizg to średnia długość drogi kości stopy w płaszczyźnie XZ na taki odcinek. Pomiar obejmuje również niepełne podpory na brzegach ujęcia i ruch kostki podczas przetaczania buta.
- Zagłębienie to największa głębokość podeszwy pod poziomem Y = 0 dla obu stóp.
- Skok to największa odległość 3D między kolejnymi próbkami jednej z sześciu kości. Tabela wskazuje kość i końcową klatkę. Porównuj ujęcia przy tym samym FPS.

Przy zmianach w `EnemyView` sprawdź, czy nadal istnieją `advanceAnimation` i `actions`. Scena korzysta z nich diagnostycznie, żeby wykonać także pośrednie kroki miksera przed narysowaniem kadru i odczytać wagi bez rozszerzania interfejsu widoku.
