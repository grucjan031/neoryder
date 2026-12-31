# Bronie i pociski — F1 #06, F2-03

## Audyt B5 — punkt wyjścia

Pomiar w Node na b88f9183. Krok 1/60 s, seed `B5`, rzeczywiste `Weapon`, `HeldItem`
i metody odrzutu kontrolera, pojemność 100, chłodzenie 45/s. Czasy od próbki
wejścia do zdarzenia w symulacji nie obejmują opóźnień urządzenia i ekranu.

- Gotowa broń strzela w pierwszym kroku (0–16,7 ms od kliknięcia). Dwa
  jednokrokowe kliknięcia M417N w odstępie 50 ms dały jeden strzał.
  Pistolet przy 100 ms też oddał jeden, choć do końca odnowienia zostało
  dokładnie 150 ms. Podczas hitstopu krótki klik przepada.
- M417N z biodra po jednym strzale podniósł kamerę o 0,715° i obrócił
  o +0,04408°. Pion wrócił w 4 krokach, poziom pozostał nawet po 100.
  Półkąt z biodra / przy oku wynosi 2° / 0,064°, dla PM 2,4° / 0,96°,
  pistoletu 0,35° / 0,14°, snajperki 0° / 0°. Ostatnie trzy mają
  odrzut modelu bez ruchu kamery. M417N przegrzał się po 30 strzałach,
  PM po 19. Zamiast wymiany magazynka jest 90 kroków blokady.
  Blaster ma dodatkowo aktywne chłodzenie G.
- ADS osiąga 0,445 po 5 krokach i 1 po 11. FOV i ręce dostają 60 próbek/s
  nawet przy szybszym renderze. Pad i dotyk mają opór do 55% w promieniu
  5° i przyciąganie do 3° podczas ruchu, także przy próbie odejścia od celu.
- Przegląd HUD i audio bez odsłuchu. Krzyż trafienia trwa 220 ms, zabójstwa
  450 ms. Kolejna śrucina może od razu zastąpić ważniejszy sygnał.
  `hitGun` i `kill` są odrębne, ton 1480–2050 Hz przez 75 ms wymaga
  zabójstwa w głowę. Talent `gunDeadeye` nie oznacza krytyka w zdarzeniu.
  Korpus i kończyny już reagują na kierunek i siłę względem 25 obrażeń,
  lecz pierwszy izolowany strzał w głowę daje stałe 36° u lekkiej piechoty.
- Run ma jedną rezerwę tempa. W obu sektorach po szybkim oczyszczeniu
  fali przed następną może zostać pełne 2,5 s bez przeciwników.
  Warto skrócić tylko tę ciszę, zachowując czas na walkę z niedobitkami.

### Wyniki po zmianach

| Próba | Przed | Po |
| --- | --- | --- |
| Klik gotowej broni | pierwszy krok | pierwszy krok |
| Klik i zwolnienie w hitstopie | brak strzału | jeden w pierwszym dodatnim kroku |
| M417N, dwa kliknięcia co 50 ms | 1 pocisk | 2 pociski w odstępie 6 kroków |
| Pistolet, dwa kliknięcia co 100 ms | 1 pocisk | 2 pociski w odstępie 15 kroków |
| M417N, pozostały pion / poziom po 4 krokach bez ognia | 0° / +0,04408° | 0° / 0° |
| M417N, półkąt biodro / ADS, strzały do blokady | 2° / 0,064°, 30 | bez zmian |
| ADS, symulacja / obraz w połowie między krokami 5 i 6 | 11 kroków / 0,583 | 11 kroków / 0,514 |
| Pad i dotyk, maksymalny opór / promień przyciągania | 55% / 3° | 36% / 2,5° |
| Izolowane trafienie w głowę za 12,5 / 25, bez redukcji ruchu | 36° / 36° | 18° / 36° |
| Krytyk w korpus z talentu | zwykły krzyż | zewnętrzny romb i ton |
| Ochrona sygnału zabójstwa przed zwykłym trafieniem | 0 ms | 120 ms czasu gracza |
| Maksymalna pozostała przerwa po wybiciu fali runu | 2,5 s | 1,5 s |
| Bot, zwycięstwa i mediana czasu zwycięstw | 7/8, 212,18 s | 7/8, 210,97 s |

`generateBalance` zwrócił te same czasy dla 53 typów przeciwników w obu
układach. Bramka na otwartej przestrzeni przeszła, informacyjna przy ścianie
pozostała niezaliczona. W `weaponEffective.measure` dla 17 broni po 128 prób
w 9 scenariuszach największa zmiana TTK wyniosła +0,00059% (M260).
Obie serie bez naruszeń `violations`. Model sam kompensuje kierunek między
strzałami. Test kontrolera sprawdza osobno powrót kamery po ruchu ręki.

Bot `runFight` grał Strzelcem w Kurogane na normalnym poziomie, z zagrożeniem
z zestawu, bez ekwipunku, dla poziomów 1 i 10, umiejętności `average` i
`good`, seedów `walka1` i `walka2`. Przy buforowaniu wszystkich automatów
wygrał 5/8. Dwie kontrolne próby średniego bota na poziomie 1 pokazały, że
bufor wolnego Blastera szkodzi przy zmianie celu. Obie przegrał nawet przy
starych przerwach i obie wygrał bez tego bufora przy krótszych przerwach.
W końcowej serii zmieniły się rozstrzygnięcia dobrego bota na poziomie 10.
Wygrał `walka1` zamiast zginąć na bossie, w `walka2` zginął na laserze
w trzeciej warstwie zamiast wygrać. To mała próba kontrolna.

W `?scene=weapons-test&debug=1&seed=B5` sprawdź szybki dwuklik pistoletem,
potem `weapon rifle`, krótkie serie i zmianę kierunku w trakcie powrotu.
Przytrzymaj PPM i puść w połowie wejścia. W `?scene=arena&loadout=gunner&debug=1`
porównaj korpus, głowę i zabójstwo, również przy redukcji ruchu i wyciszeniu.

## Sloty 1/2/3 i kategorie broni

Gracz ma trzy sloty pod klawiszami 1–3: **1 — walka wręcz** (ostrze, zawsze
zajęty), **2 — broń główna**, **3 — broń podręczna**. Każda broń ma w danych pole
`category`, a `src/data/weaponCategories.json` przypisuje kategorii klasę slotu
(`primary` albo `sidearm`) i kolejność w warsztacie:

| Kategoria                    | Klasa     | Bronie                   |
| ---------------------------- | --------- | ------------------------ |
| `rifle` — Karabiny           | główna    | `rifle`                  |
| `smg` — Pistolety maszynowe  | główna    | `smg`, `pm45`            |
| `shotgun` — Strzelby         | główna    | `scatter`, `sg8`         |
| `sniper` — Snajperki i kusze | główna    | `sniper`, `crossbow`     |
| `energy` — Broń energetyczna | główna    | `beam`, `arcCaster`, `pulseBow` |
| `launcher` — Granatniki      | główna    | `emp`, `clusterLauncher` |
| `pistol` — Pistolety         | podręczna | `blaster`, `pistol`      |
| `revolver` — Rewolwery       | podręczna | `revolver`, `r90`        |

Reguły (`src/combat/weapons/weaponSlots.ts`, czyste funkcje): zestaw ma 1–2
bronie, najwyżej jedną podręczną; drugą broń główną (w slocie 3, zamiast
podręcznej) dopuszcza dopiero perk `dualPrimary` z talentu **Podwójny arsenał**
(`gunnerDualPrimary`). Zapis jest normalizowany: bronie główne przed podręczną,
więc `weapons[0]` to slot 2, gdy jest broń główna. Sama broń główna zawsze leży
w slocie 2. Nowa gra zaczyna bez broni głównej (slot 2 pusty, w slocie 3 Blaster);
pierwszą broń główną kupuje się w warsztacie (Karabin od poziomu 1, 32 NOX).
Nowa broń = nowy plik danych z `category`; nowa kategoria = wpis w
`weaponCategories.json` i nazwa w `workshop.pl.json` → `arsenal.categories`.

W scenie `weaponKeyTarget(action, weapons, categoryOf)` zamienia klawisz na cel:
`weapon1` → `HeldItem.requestBlade()`, `weapon2`/`weapon3` → indeks broni ze slotu
2/3 (`selectWeapon` + `requestGun`); pusty slot nic nie robi. Ponowny klawisz
aktywnej broni jej nie chowa (chowa ją klawisz 1 albo R). Gotowe zestawy
(`src/data/loadouts/`) mogą mieć dwie bronie główne; zestaw z trzema broniami
(zapis runu sprzed slotów) jest przycinany do broni głównej i podręcznej.
Sprawdzenie w 30 s: `?scene=arena&debug=1&loadout=gunner` (2 — Karabin,
3 — Rozpraszacz, 1 — ostrze) oraz kryjówka → Warsztat → Arsenał.

## Trzy bronie do pustych kategorii: SG-8, PM-45, R-90

Liczby w `src/data/weapons/{sg8,pm45,r90}.json`, ceny w `unlocks.json`.

| Broń | Sposób gry | Liczby | Sklep |
|---|---|---|---|
| SG-8 Zawieja (`shotgun`) | ogień ciągły, słaby pojedynczy strzał | 6 śrucin × 9, 3,2/s, rozrzut 7°, ciepło 11, zasięg 13,5 m | 170 NOX, poziom 6 |
| PM-45 Szerszeń (`smg`) | celny w biegu i ślizgu | 9 obrażeń, 8/s, rozrzut 2,1°, głowa ×2,2, ciepło 5 | 180 NOX, poziom 7 |
| R-90 Dzwon (`revolver`) | jeden potężny strzał, silny odrzut | 120 obrażeń, 1,35/s, ciepło 40, spadek od 12 m do 0,45 przy 30 m | 200 NOX, poziom 8 |

Pole `sprintSpreadScale` (opcjonalne, ≥ 1) zastępuje dla jednej broni
`tuning.weapons.sprintSpreadScale`. PM-45 ma 1: z biodra w sprincie strzela jak stojąc.
Skok nadal rozrzuca (`airSpreadScale`).

Skuteczność (`measure` z `src/balance/weaponEffective.ts`, średnia geometryczna TTK) trzyma się
w ±10% broni z tej samej kategorii: SG-8 względem Rozpraszacza w zasięgu strzelby, PM-45
względem pistoletu maszynowego na wszystkich dystansach, R-90 względem rewolweru do 20 m
(dalej z założenia słabnie). Pilnuje tego `tests/unit/newWeapons.test.ts`. `measure` przyjmuje
też strzelby i listę scenariuszy; raport zbiorczy (`guns`) nadal obejmuje tylko broń
jednopociskową.

Modele wszystkich trzech w `tools/blender/weapons_v2.py`: `auto_shotgun` (SG-8),
`machine_pistol` (PM-45) i `break_pistol` (R-90; węzeł `grip_wood` z własnym materiałem drewna).
Dźwięki: `python tools/audio/categoryShots.py`.

Sprawdzenie w 30 s: `?scene=weapons-test&debug=1`, potem `weapon sg8` / `pm45` / `r90`,
`mod <id>` i `ads optic <id>`.

## Łuk impulsowy

`pulseBow` to główna broń energetyczna za 360 NOX od poziomu 5. Przytrzymanie LPM napina cięciwę.
Po 0,7 s na 0,22 s pojawia się biały sygnał i słychać ton gotowości. Puszczenie LPM w tym
oknie daje +20% obrażeń. Dłuższe trzymanie zachowuje pełny strzał bez premii. PPM przybliża
obraz 1,3×. Nie ma krzyża HUD, przyrządów mechanicznych, optyki ani przegrzania.
Zmiana przedmiotu i śmierć przerywają naciąg. Po strzale potrzeba 0,4 s do kolejnego naciągu.

| Napięcie | Trafienie i wybuch | Promień | Prędkość |
| --- | --- | --- | --- |
| Dolna granica | 10,8 + 7,2 | 1,04 m | 47,25 m/s |
| 50% | 23,1 + 15,4 | 1,82 m | 76,125 m/s |
| Pełne | 60 + 40 | 2,6 m | 105 m/s |
| Idealne | 72 + 48 | 2,6 m | 105 m/s |

Obrażenia rosną z kwadratem postępu. Promień i prędkość rosną liniowo. Ściany zatrzymują falę.
Pocisk korzysta z `lob.draw`, `#gun`, `#wybuch` oraz `#pulse`. Rozwój wspierają szybkość ataku,
modyfikatory eksplozji oraz [dwa gniazda do wyboru stylu](weaponModules.md#łuk-impulsowy).
Warsztat podaje 91 obrażeń/s dla pełnych trafień w korpus przy cyklu 1,1 s. Wypuszczanie na
początku okna daje około 109 obrażeń/s. Kusza przebija linię celów bez oczekiwania na pierwszy
strzał, a granatnik kasetowy obejmuje większy obszar. W [raporcie](../balance.md) bot
wypuszcza impuls po osiągnięciu pełnego naciągu.

### Próba w grze

Otwórz `?scene=weapons-test&debug=1` i wpisz `weapon pulseBow` w konsoli. Porównaj krótki
klik, zwolnienie przy białym sygnale i długie przytrzymanie. Sprawdź ruch lewej ręki na
majdanie, prawą dłoń wracającą na cięciwę i drgania po strzale. Wpisz `mod bowNova` i
`mod bowReflex`, aby trafić dwa manekiny. `mod none` przywraca wersję bazową.

## Arsenał drugiej generacji

Łukomiot (`arcCaster`) oddaje cztery strzały na sekundę. Pierwszy cel wyznacza promień kamery do 16 m. Każdy z maksymalnie trzech przeskoków wybiera najbliższego żywego wroga do 6 m, z wolną linią do celu. Przy równej odległości pierwszeństwo ma niższe ID encji. Kolejne trafienia zadają 75% obrażeń poprzedniego, a każdy cel może otrzymać tylko jedno trafienie na strzał.

Granatnik kasetowy (`clusterLauncher`) używa trybu `lob`. Opcjonalne pole `cluster` określa liczbę, obrażenia, promień wybuchu i rozrzut podpocisków. Główna eksplozja zadaje 30 obrażeń w promieniu 3 m, a cztery ładunki po 10 obrażeń (promień 1,8 m, rozrzut 2 m) wybuchają po 0,3–0,6 s. Przy pełnym pokryciu to 70 obrażeń obszarowych na cel; EMP zadaje 8, bo jest granatem statusowym (przeciążenie), nie bronią obrażeń. Każdy wybuch przechodzi przez ochronę drużyn w `DamageSystem`.

Łukomiot rysuje od emitera do kolejnych celów trzy wstęgi zwrócone do kamery. Wstęgi i błyski na końcach odcinków gasną w 0,1 s. Warsztat podaje 100 obrażeń na sekundę dla pierwszego celu oraz liczbę przeskoków i spadek obrażeń na przeskok.

DPS granatników w warsztacie zakłada bezpośrednie trafienie i pełne pokrycie celu wybuchami. Kaseta zadaje 15 obrażeń przy trafieniu, 30 przy głównym wybuchu i 4 × 10 z podpocisków. Przy 0,8 strzału na sekundę daje to 68 obrażeń na sekundę (górna granica; pojedynczy cel rzadko łapie wszystkie podpociski). Dla EMP odpowiednia wartość to (2 + 8) × 0,8 = 8.

Warsztat oznacza moduły drugiej generacji jako **GEN II**. Rozszczepiacz w slocie wylotowym tworzy po zabiciu trzy jednorazowe odłamki w stożku 40°, każdy za 35% obrażeń pocisku. Kondensator w slocie ogniwa przy wejściu w przegrzanie razi i odpycha wrogów do 4 m. Magnetyczny zaczep w podwieszeniu (`grip`) mocuje granat do trafionego celu do końca zapalnika. Zakup zaczepu wymaga naszywki mistrzowskiej EMP.

Z5: `WeaponDeps.attackSpeed()` (opcjonalne, domyślnie 1) skraca odstęp pomiędzy
strzałami do `1 / fireRateHz / attackSpeed`. Pokój i arena przekazują żywy odczyt
`playerStats.attackSpeed` z bazą 1. Ograniczenie korzysta ze wspólnej pary
`tuning.melee.attackSpeedMin/Max` (0,5–2). Ciepło pojedynczego strzału pozostaje
bez zmian. Laser ciągły nie ma odstępu `fireRateHz`: jego `tickHz`, DPS i ciepło
na sekundę pozostają bez zmian. Obrażenia wszystkich trybów skaluje `DamageSystem`
przez `outgoing` gracza. Testy kontraktu: `tests/unit/playerDamageStats.test.ts`.

Kod symulacji: `src/combat/weapons/`. Render: `src/render/projectileRenderer.ts`.
Scena: `?scene=blaster-test&debug=1&seed=test`. Symulacja nie importuje Three.js
ani DOM, używa stałego kroku i przekazanego `EventBus` oraz `Rng`.

## Dane blastera

W arenie [HeldItem](hands.md) wybiera przedmiot w ręku: LPM — atak/strzał,
R — zamiana ostrze/broń. 1 dobywa ostrza, 2/3 wybierają slot broni i żądają jej dobycia;
zmiana między broniami jest natychmiastowa. Ostrze → broń trwa `hands.swapS`,
czeka na koniec ciosu i pozwala zakończyć trwającą zmianę nowym kliknięciem
LPM. Spust trafia wtedy do broni w tym samym kroku. Nietrzymane bronie wyłącznie stygną (`Weapon.cool`). Z bronią w ręku
PPM to celowanie (nie blok); środkowy przycisk (rzut) oraz PPM w trakcie zamiany
natychmiast przywracają ostrze (szczegóły: [hands.md](hands.md)). Gunner oraz oba buildy strzeleckich
hybryd zaczynają z bronią (`startHeld`). Przy `startHeld: "gun"` opcjonalne
`startWeapon` wskazuje identyfikator z listy `weapons` po uporządkowaniu slotów.
Pistolero Rezonansu dobywa `pistol` ze slotu 3, a Rozpraszacz zostaje w slocie 2.
Bez pola gra wybiera pierwszą broń z listy. Start i reset areny lub pokoju
przywracają ten wybór. Starsze zapisy działają bez migracji.

`src/data/weapons/*.json` są ładowane przez `import.meta.glob` i walidowane przy
ładowaniu przez `weaponSchema.ts`. `weaponDefinitions: ReadonlyMap<string,
WeaponDefinition>` pomija `plasmaBlade.json`. `loadWeapon(unknown)` rzuca czytelny
wyjątek z nazwą błędnego pola, a `loadWeaponDefinitions` odrzuca powtórzone ID.
Wariant broni powstaje przez dane zgodne ze schematem.

| Pole                | Wartość początkowa | Jednostka                 |
| ------------------- | ------------------ | ------------------------- |
| id                  | blaster            | identyfikator             |
| name                | Blaster            | nazwa UI                  |
| fireMode            | projectile         | tryb strzału              |
| automatic           | true               | ogień ciągły              |
| damage              | 28                 | obrażenia                 |
| fireRateHz          | 6                  | strzały/s                 |
| heatPerShot         | 9                  | ciepło/strzał             |
| projectileSpeed     | 60                 | m/s                       |
| projectileLifetimeS | 2                  | s                         |
| spreadDeg           | 0.6                | półkąt stożka w stopniach |
| tags                | `['#gun']`         | tagi obrażeń              |

`Blaster(owner, ctx, stats, projectiles, definition?, team?)` otrzymuje zależności
w konstruktorze. Scena zapewnia bazowe `Stats({ heatCapacity: 100, coolingRate: 45 })`.
`step(dt, { triggerHeld, origin, dir })` strzela przy trzymaniu spustu, z odstępem
`1 / fireRateHz`. Zwolnienie spustu nie kumuluje zaległych strzałów. `dt <= 0`
nie przesuwa czasu ani nie strzela. Rozrzut pochodzi z `ctx.rng.fork('blaster')`;
jest deterministyczny, niezależny od strumienia rodzica, równomierny na dysku
prostopadłym do kierunku strzału. Każdy strzał emituje `weapon_fired`.

## Tryby i dane F2-03

`Weapon(owner, ctx, stats, deps, definition, team?)` obsługuje wspólne tempo,
ciepło, blokadę i zbocze spustu. `deps.projectiles` udostępnia `spawn`.
`Blaster extends Weapon` zachowuje konstruktor i publiczne API F1, domyślne liczby
oraz strumień RNG `fork('blaster')`. Pozostałe bronie używają `fork(definition.id)`;
`reset()` odtwarza strumień i zeruje ciepło, blokadę, odnowienie oraz stan spustu.
Licznik `shots` pozostaje kumulacyjny, jak w F1.

`WeaponDefinition` to `z.discriminatedUnion('fireMode', ...)`. Wspólne pola:
`id`, polska nazwa `name`, `damage`, `fireRateHz`, `automatic`, `heatPerShot`,
`tags`, opcjonalne `statuses: [{ id, durationS, stacks? }]`. Obecne tryby mają
także `projectileSpeed`, `projectileLifetimeS` i `spreadDeg`.
Pola wspólne są oddzielone od pól pocisku, aby rozszerzyć unię w F2-04.

| Tryb         | Działanie i dodatkowe pola                                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `projectile` | Jeden pocisk na strzał, rozrzut jak blaster F1.                                                                                               |
| `spread`     | `pellets` (całkowite ≥ 2) pocisków, każdy z pełnym `damage`, każdy kierunek losowany niezależnie przez `Rng` w stożku o półkącie `spreadDeg`. |
| `pierce`     | Jeden pocisk, `pierceCount` (całkowite ≥ 1) różnych celów, `pierceFalloff` w zakresie 0..1.                                                   |

Kod trybów jest w `src/combat/weapons/fireModes/`. Dla `automatic: false`
strzał wymaga nowego kliknięcia (`triggerPressed` lub początek trzymania).
Wciśnięcie podczas przegrzania przepada. Trzymanie nie wywoła strzału po odblokowaniu.
Wciśnięcie w ostatnich `tuning.weapons.triggerBufferS` (0,15 s)
odnowienia zostaje zapamiętane (najwyżej jeden strzał) i pada w pierwszym kroku
symulacji, gdy broń jest gotowa. Wciśnięcie wcześniej przepada. Bufor kasuje się
przy przegrzaniu, zmianie broni (`cool`) i `reset()`. Automaty o bazowym
tempie od `autoBufferMinHz` (10 Hz) mają osobne okno `autoTriggerBufferS`
(60 ms). Ciągłe trzymanie nie dodaje strzału po zwolnieniu.
Dla `automatic: true` trzymanie strzela z częstotliwością `fireRateHz`.
Ciepło i `weapon_fired` naliczane są raz na strzał, również dla rozpraszacza.
Tryby `beam` i `lob` opisuje sekcja F2-04.

Przy `dt <= 0` broń może zapamiętać jeden nowy klik do najbliższego dodatniego
kroku, bez ruchu zegarów. Wiązka i naciąg nadal wymagają trzymania.
Kolejność dodatniego kroku `Weapon.step(dt, input)` to (1) chłodzenie
i odliczanie blokady oraz odnowienia (`advanceCooling`; ciepło zewnętrznie
doprowadzone do maksimum też uruchamia blokadę); (2) dla `beam` osobna ścieżka;
(3) zbocze spustu (`pressed`) i bufor; (4) strzał, jeśli spust/bufor, brak blokady
i odnowienie = 0. Strzał: pociski → `cooldown = 1 / fireRateHz / attackSpeed`
(bez przenoszenia reszty czasu, więc tempo jest zaokrąglone do kroków symulacji)
→ `shots++` → `heat.add(heatPerShot, { resetDelay: true })` → blokada, jeśli ciepło
≥ maksimum → `weapon_fired { weapon, owner }` → `heat_changed`. `reset()` zeruje
stan, ale nie emituje `heat_changed`.

Celowanie (ADS): `WeaponInput.aim` (0–1, wygładzone przez `HeldItem`) skaluje stożek
rozrzutu: `spreadScale = 1 + (tuning.player.aim.spread × aimSpreadScale − 1) × aim`
(`aimSpreadScale` z definicji, domyślnie 1; `tuning.player.aim.spread` = 0,4).
Laser nie używa `aim` ani `attackSpeed`. Pozostałe opcjonalne pola definicji,
wszystkie dodatnie: `aimFovScale` (0,2–1; domyślnie `tuning.player.aim.fovScale`),
`aimInScale` (mnożnik `aim.inS`), `aimSensitivityScale` (mnożnik `aim.sensitivity`) oraz
`aimMagnification` (≥ 1, realne powiększenie: FOV w ADS = `2·atan(tan(FOVbazowy/2) / powiększenie)`,
zastępuje `aimFovScale`; czułość skaluje się o `powiększenie^−0,8`, gdy brak własnej
`aimSensitivityScale`, patrz `adsFovScale` i `adsSensitivityScale` w `fpsCamera.ts`);
ustawiają je moduły optyki ([weaponModules.md](weaponModules.md)). Pole `model`
(nazwa GLB) i `grip` (chwyt dłoni, [hands.md](hands.md)) są tylko widokiem FPP;
`previewPitch` (rad, 0–1,2) pochyla kamerę podglądu w warsztacie dla broni z
elementami rozłożonymi na boki (kusza: 0,65; domyślnie 0,3).
Pola pocisków mają też `ricochets` (opcjonalne, liczba odbić od świata) oraz
`pierceCount` (domyślnie 1) i `pierceFalloff` (domyślnie 0) — dla każdego trybu
pociskowego `pierceCount > 1` włącza przebicie (tak działa moduł Przebicie).
Kolejność losowań `Rng` na pocisk: kąt `float(0, 2π)`, potem promień
`sqrt(next()) × tan(spreadDeg)`; wynik to znormalizowany `forward + right·x + up·y`.

### Widok przez przyrządy w ADS

Pola `ironSight.rear` i `ironSight.front` w danych broni wyznaczają
linię od szczerbinki do czubka muszki w metrach, w osiach modelu GLB
(przód to −Z). Położenie oka leży na przedłużeniu tej linii za szczerbinką,
w odległości `ironSight.eyeReliefM` albo `tuning.player.aim.ironEyeReliefM`.
Przy pełnym ADS obrót broni wyrównuje linię przyrządów do osi kamery, a
przesunięcie pokrywa położenie oka z początkiem kamery. Oba przejścia używają
wygładzonego postępu z `HeldItem`.

Modele mają punkty skalibrowane ręcznie na geometrii GLB. Blaster, pistolet,
karabin i rozpraszacz używają wymodelowanych przyrządów. Laser ciągły dostał
muszkę, a granatnik EMP i snajperka oba przyrządy. Zapasowe przyrządy snajperki
są nad fabryczną obudową lunety. Ich podstawy definiują `rearBaseY` i
`frontBaseY`, a szerokość zależy od przekroju korpusu i
`tuning.player.aim.ironGeometry`.

Zamontowana optyka przejmuje linię celowania. Znak i punkt odniesienia okularu
pochodzą z `visual.sight` modułu, a luneta (4×, 8×) używa `aimMagnification` i od 4× przyciemnia obraz wokół okularu.
`swayScale` i `bobScale` w `tuning.player.aim` wygaszają kołysanie oraz
opóźnienie obrotu do zera w pełnym ADS. Celownik HUD gaśnie podczas
podnoszenia broni. W pełnym ADS odrzut cofa model wzdłuż osi kamery,
dzięki czemu punkt celowania pozostaje na środku także podczas serii.

Kontrola ręczna w `?scene=weapons-test&debug=1` używa PPM i komend
`weapon <id>`, `ads optic <id|none>` oraz `ads guide on|off`.
Panel lil-gui „Dane przyrządów ADS” pokazuje współrzędne i odległość oka
dla wybranej broni lub optyki.
`ads eye` odczytuje położenie oka, `ads eye x y z` nadpisuje je dla aktualnej
broni i celownika na czas sceny, a `ads eye reset` przywraca dane.
Po przytrzymaniu PPM środek znaku lub czubek muszki w szczerbince powinien
wypaść w środku krzyża kontrolnego.

Wszystkie dane mają tag `#gun`. Wstępny balans względem blastera (F2-18 dopracuje TTK):

| ID / nazwa                     | Tryb / spust      | Obrażenia  | Strzały/s | Ciepło | Prędkość m/s | Życie s | Półkąt ° | Parametry                                                               |
| ------------------------------ | ----------------- | ---------- | --------- | ------ | ------------ | ------- | -------- | ----------------------------------------------------------------------- |
| `blaster` / Blaster            | projectile / auto | 28         | 6         | 9      | 60           | 2       | 0,6      | Jedyna broń główna nowego gracza.                                       |
| `pistol` / Pistolet            | projectile / semi | 32         | 4         | 9      | 70           | 2       | 0,35     | Mocniejszy i oszczędniejszy pojedynczy strzał.                          |
| `rifle` / Karabin              | projectile / auto | 12         | 10        | 10     | 75           | 2       | 1,1      | Szybka seria, mniejsze obrażenia pocisku.                               |
| `scatter` / Rozpraszacz        | spread / semi     | 10 na śrut | 1,5       | 28     | 45           | 0,3     | 6        | 8 śrutów, maksymalny zasięg 13,5 m.                                     |
| `sniper` / Snajperka           | pierce / semi     | 80         | 0,8       | 45     | 180          | 2       | 0        | 3 cele; spadek 0,25: obrażenia 80 → 60 → 45; odnowienie 1,25 s (F2-18). |
| `revolver` / Rewolwer          | projectile / semi | 58         | 1,9       | 20     | 95           | 2       | 0,2      | Do dwóch celów, drugi otrzymuje 70% obrażeń.                            |
| `smg` / Pistolet maszynowy     | projectile / auto | 8          | 15        | 5,5    | 65           | 1,2     | 2,4      | Szybka seria na bliski dystans.                                         |
| `crossbow` / Kusza magnetyczna | pierce / semi     | 95         | 0,9       | 38     | 60           | 2,5     | 0        | Do czterech celów, spadek obrażeń o 15% na cel i ogłuszenie na 0,5 s.   |

## Ciepło

`blaster.heat` to wspólny `ResourcePool`: start 0, maksimum czytane na żywo
z `stats.get('heatCapacity')`, zmiana/s z `-stats.get('coolingRate')`.
Strzał wykonuje `heat.add(heatPerShot, { resetDelay: true })`.
Chłodzenie zaczyna się po `tuning.weapons.coolDelayS` (0,25 s).

Osiągnięcie maksimum uruchamia blokadę `tuning.weapons.overheatLockS` (1,5 s).
Chłodzenie działa w czasie blokady, a po jej upływie strzały są ponownie dozwolone.
Hitstop wstrzymuje oba zegary. `overheat()` ustawia maksimum i rozpoczyna blokadę
natychmiast (komenda debug). `overheated` i `shots` są dostępnymi odczytami.
`heat_changed` zawiera `{ id, current, max, overheated }`: emisja przy strzale,
wejściu/wyjściu z przegrzania oraz najwyżej co 0,1 s podczas chłodzenia.

### Aktywne chłodzenie blastera

Po przegrzaniu dobytego blastera gracz może nacisnąć G (akcja „Chłodzenie blastera”
w ustawieniach sterowania). HUD pokazuje przypisany klawisz i napis „Chłodź teraz”
od 0,50 s do chwili poprzedzającej 0,80 s czasu gracza. Liczy się nowe naciśnięcie.
Trafienie w okno skraca pozostałą blokadę o 0,55 s, najwyżej do zera. Bonus
można uzyskać raz na przegrzanie. Ciepło nadal opada według statystyki `coolingRate`.

Próba przed oknem lub po nim dodaje 0,35 s kary. W czasie kary kolejne naciśnięcia
są ignorowane. Po jej upływie od razu otwiera się nowe okno na 0,30 s. Jeśli
do końca blokady zostało mniej niż 0,30 s, gra rezerwuje pełne okno na poprawkę.
Bez interwencji gracza przegrzanie trwa bazowe 1,5 s.

Obiekt `activeCooling: {}` w `src/data/weapons/blaster.json` włącza mechanikę.
Domyślne czasy w sekundach pochodzą z `tuning.weapons.activeCooling`.
Definicja broni może nadpisać `windowStartS` (≥ 0), `windowDurationS`,
`bonusS` i `penaltyS` (> 0). Broń bez tego obiektu stygnie pasywnie.

**Próba w 30 sekund.** Otwórz `?scene=blaster-test&debug=1`, przytrzymaj LPM
do przegrzania, puść spust i naciśnij G przy „Chłodź teraz”. Sprawdź napis
„Blokada skrócona” i moment kolejnego strzału. W następnej serii wciśnij G
zaraz po przegrzaniu. Po komunikacie „Blokada wydłużona” puść klawisz i naciśnij
go ponownie w oknie. Komenda `overheat` pozwala powtórzyć próbę bez serii strzałów.

## Wspólny ProjectileSystem

Pociski obu drużyn, rykoszety, laser i przeskoki Łukomiotu korzystają z maski `World | BulletBlocker`. Kształt dekoracji i bloków z modelem o stałej skali to zbiór pudełek wypalony z siatki GLB (`src/world/decorShapes.json`, `node tools/maps/bakeDecorShapes.mjs [model…]`), więc strzał obok modelu, pod blatem lub przez kratę leci dalej. Liście, płatki i woda nie zatrzymują kul. Statyczne kształty mapy dzielą jedno ciało Rapiera. Pole `blocksBullets` pozwala zmienić zachowanie instancji. Bryła bloku pod takim modelem i ukryty blok wypełniony w co najmniej połowie widocznym obiektem zatrzymują tylko ciała (`bodyOnlyBlocks`); pole `bullets` bloku to ręczny wyjątek. Zwykłe sensory świata przepuszczają strzały. Zarejestrowane hurtboxy celów misji przyjmują trafienia.

Konstruktor przyjmuje `(world, entities, hurtboxes, damage, bus, tuning)`.
System jest wspólny dla gracza, AI i parowania. `spawn(spec)` zwraca nowy
`EntityId`, rejestruje encję `kind: 'projectile'` z drużyną ze specyfikacji
i emituje `projectile_spawned { id, owner, team }`.

Pula ma `tuning.weapons.maxProjectiles` slotów (256), zaalokowanych przy tworzeniu
systemu. Sloty ponownie wykorzystują obiekty pozycji i kierunku. Przy pełnej puli
**najstarszy aktywny pocisk jest usuwany**, jego encja niszczona, a slot używany
przez nowy pocisk z nowym ID. Limit określa pojemność przy tworzeniu systemu;
zmiana w panelu obowiązuje dla następnej instancji. Nie powstają ciała Rapier
ani collidery pocisków. `activeCount` zwraca zajętość, `dispose()` zwalnia encje.

`ProjectileSpec` zawiera pola z kontraktu F1: `owner`, `team`, `origin`, `dir`,
`speed`, `damage`, `tags`. Opcjonalne `lifetimeS` wybiera czas życia; bez niego
obowiązuje `projectileLifetimeS` z danych blastera (2 s). Blaster przekazuje
czas życia swojej definicji. System kopiuje origin, normalizuje dir i odrzuca
zerowy/nieskończony kierunek. Opcjonalne `statuses` są kopiowane do slotu
i przekazywane do `DamageInfo.statuses`, dalej zwykłą drogą przez `DamageSystem`.
Stan pocisku zawiera liczby, wektory, tagi, statusy i tablicę ID trafionych celów.

W każdym dodatnim kroku Rapier wykonuje `castRayAndGetNormal` po całym odcinku
przemieszczenia, najwyżej do pozostałego czasu życia. Zapobiega to przelatywaniu
szybkiego pocisku przez cienkie przeszkody. Filtry zapytania:

| Drużyna | Grupa promienia                    | Trafiane grupy         |
| ------- | ---------------------------------- | ---------------------- |
| player  | PlayerProjectile                   | Enemy + World          |
| enemy   | EnemyProjectile                    | Player + World         |
| neutral | PlayerProjectile + EnemyProjectile | Player + Enemy + World |

Filtr collidera celu musi dopuszczać odpowiednią grupę pocisku. Collider
właściciela jest pomijany przez predykat rejestru. Trafiony hurtbox przekazuje
obrażenia przez `DamageSystem.deal`, z mnożnikiem hurtboxa oraz punktem i kierunkiem
trafienia. Bez `pierce` pocisk wraca do puli przed emisją obrażeń, więc trafia
tylko raz. Trafienie świata lub koniec życia również niszczy encję i zwalnia slot.
Dodatkowe reguły drużyn i nietykalności nadal należą do `DamageSystem`.
Pocisk trafia tylko hurtboxy (poza właścicielem i już trafionymi) oraz collidery
grupy `World`; kapsuły ruchu postaci są pomijane. Kwota obrażeń: `damage ×
multiplier hurtboxa`; `damage_dealt` powstaje w `DamageSystem`.

Kolejność w kroku jednego pocisku: ruch (dla `gravity ≠ 0` najpierw całkowanie
balistyczne, kierunek = wektor przemieszczenia) → pętla sweepów po pozostałym
dystansie → odjęcie `dt` od `remainingS` → wygaśnięcie (wybuch dla `lob`, inaczej
zwolnienie). Przy trafieniu hurtboxa: najpierw interceptory, potem rykoszet (tylko
świat), wybuch, a dopiero na końcu zwykłe trafienie.

Interceptory: `addInterceptor(fn)` (zwraca funkcję wyrejestrowania) dostaje
`ProjectileHit { projectile, owner, team, target, point, dir, speed }` przed
zadaniem obrażeń; `true` oznacza przejęcie (Bariera, parowanie ostrzem).
Przejęty pocisk zostaje 0,05 m przed punktem trafienia, kończy krok bez
odejmowania czasu życia i nie zapisuje celu jako trafionego. Gdy interceptor wywołał
`reflect`, następny krok leci już w nowym kierunku i z nową drużyną.

Rykoszet (`ricochets`): trafienie w świat (bez hurtboxa) przy dodatnim liczniku
odbija kierunek i wektor prędkości `d − 2(d·n)n`, zmniejsza licznik, przesuwa
pocisk o 1e-4 m od ściany i leci dalej przez pozostały dystans kroku. Nie czyści
`hitTargets` (cel trafiony przed odbiciem nie dostanie drugiego trafienia).

`ProjectileSpec.pierce: { count, falloff }` pozwala trafić łącznie do `count`
różnych encji. Po trafieniu system omiata pozostały odcinek tego samego kroku,
pomijając wszystkie hurtboxy wcześniej trafionych encji, także w kolejnych
krokach. N-ty cel dostaje `damage × (1 − falloff)^(n−1)` przed mnożnikiem hurtboxa.
Ściana zatrzymuje także pocisk przebijający. Odbicie czyści historię trafień,
zachowując pozostały limit i spadek obrażeń; przechwycone trafienie nie zużywa limitu.
Nowy pocisk w slocie zeruje historię i nadpisuje statusy oraz parametry przebicia.
ID slotu jest sprawdzane po synchronicznych zdarzeniach, aby stary sweep nie
przesuwał nowego pocisku utworzonego przez handler obrażeń.

`reflect(id, newOwner, newTeam, dir, { speedMult?, damageMult? })` zmienia właściciela, kierunek oraz drużynę
w slocie i `EntityRegistry.setTeam`, emitując `projectile_reflected`.
Następny sweep używa nowego filtra; prędkość i obrażenia są zachowane (poza
jawnymi mnożnikami w opcjach). Czas życia odnawia się do pierwotnego `lifetimeS`
ze spawnu, a historia trafionych celów jest czyszczona, więc powracający pocisk
może ponownie trafić wcześniejszy cel. Nieaktywny ID jest ignorowany. `forEachActive(cb)` udostępnia
`(id, pos, dir, team)` rendererowi; przekazanych wektorów nie należy modyfikować.

## Render i scena testowa

`ProjectileRenderer` ma dwa `InstancedMesh` ze współdzieloną geometrią wydłużoną
w osi Z: cyan `getMaterial('player')` i czerwony `getMaterial('enemyGlow')`.
Orientacja odpowiada kierunkowi lotu. Scena zachowuje poprzednie pozycje przed
krokiem i interpoluje je w `render(alpha)`; współdzielone materiały nie są
zwalniane przez scenę.

`blaster-test` używa wyłącznie publicznego API `PlayerController`; kamera FPP
interpoluje stan gracza. Strzały wychodzą z pozycji oka i bieżącego kierunku
symulacji (nie z interpolowanego kadru). **LPM to akcja `attack`**, zgodnie
z `src/data/inputBindings.json`; scena używa jej jako spustu blastera. W arenie
LPM (`attack`) jest spustem, gdy w ręku jest broń; R (`swap`) zamienia ostrze i broń.

Model `blaster.glb` jest dzieckiem kamery w prawym dolnym rogu. `applyStyle`
nadaje styl, a osobne lokalne materiały neonowe węzłów `heat_vents` i `heat_cell`
interpolują cyan → czerwień wraz z `heat.fraction`. Neony używają materiału unlit
zgodnie z rendererem stylu, co daje stałą jasność bez świateł. Brak GLB zastępuje
prosta bryła. Trzej manekini `enemy_trooper.glb` mają po 100 HP ze `Stats`,
hurtbox tułowia ×1 i głowy ×1,5. Śmierć wyłącza model/collidery, odrodzenie po
`tuning.damage.respawnS` przywraca HP i emituje `health_changed`.

Debug zawiera prosty pasek HTML ciepła, przegrzania i HP. `dispose` usuwa HTML,
komendy, subskrypcje, instancje renderu, lokalne materiały/geometrie i świat WASM.

| Komenda / query                    | Działanie                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| `fire <n>`                         | kolejkuje n strzałów przed siebie, respektując szybkostrzelność i przegrzanie |
| `heat`                             | pokazuje bieżące ciepło / maksimum                                            |
| `overheat`                         | ustawia maksimum i uruchamia blokadę                                          |
| query `heat`, `overheated`         | liczba ciepła, stan blokady                                                   |
| query `activeProjectiles`, `shots` | aktywne pociski, licznik strzałów                                             |
| query `dummyHp`                    | tablica HP trzech manekinów                                                   |

## Poligon F2: weapons-test

`?scene=weapons-test&debug=1&seed=test` korzysta z `PlayerController`, wspólnego
`ProjectileSystem` i prostych brył. `src/data/scenes/weaponsTest.json` (zod)
określa sloty (`pistol`, `rifle`, `scatter`), statystyki ciepła, rozmiary,
pozycje i HP manekinów, podłogę, ścianę oraz bryłę broni. Trzy manekiny stoją
jeden za drugim przed ścianą; czwarty za nią. Zniszczone manekiny odradzają się
po `tuning.damage.respawnS`.

`1`/`2`/`3` (`weapon1..3`, zbocze `pressed`) wybierają slot, LPM (`attack`)
obsługuje spust. Komenda `weapon <id>` wstawia dowolną definicję do bieżącego slotu,
np. `weapon sniper`; nieznany ID wyświetla listę. Instancja i ciepło są osobne dla
każdej broni, zachowane przy zmianie slotu i komendzie. Nieużywane bronie nadal
stygną i odliczają blokadę. `heat` i `overheat` dotyczą bieżącej broni.
Prosty HTML pokazuje slot, polską nazwę, ciepło, przegrzanie i HP manekinów.
`dispose()` usuwa HUD, komendy, subskrypcje, encje, render i świat fizyki;
przywraca rodzica kamery i zachowuje współdzielone materiały.

Query: `weapon`, `slot` (0..2), `slots`, `heat`, `weaponHeat` (ciepło według ID),
`overheated`, `shots` (bieżącej broni), `activeProjectiles`, `dummyHp`.

Kontrola w 30 sekund: przytrzymaj LPM z pistoletem (jeden strzał), naciśnij `2`
i przytrzymaj LPM (seria), wróć na `1` i porównaj ciepło. Na `3` obejrzyj śrut.
W konsoli wpisz `weapon sniper`, wyceluj w rząd i kliknij: HP powinno wynosić
20 / 40 / 55 / 100. Przesuń się w bok, strzel w ścianę i sprawdź zatrzymanie
pocisku; `overheat` sprawdza blokadę. Oceń czytelność rozrzutu, rytm półautomatu,
tempo karabinu oraz koszt cieplny snajperki i rozpraszacza.

## F2-04: laser ciągły i granat EMP

`beam` jest osobnym wariantem schematu: `dps`, `heatPerS`, `rangeM`, `tickHz`,
`automatic: true`, tagi i opcjonalne statusy. Nie zawiera `damage`, `fireRateHz`,
`heatPerShot` ani pól pocisku. W każdym dodatnim kroku przy wciśniętym spuście
wywołuje `WeaponDeps.castBeam`; pierwszy hurtbox lub collider świata kończy promień.
W chwili tiku aktualny cel otrzymuje `dps / tickHz` przez `DamageSystem.deal`
z tagami i statusami. Pierwszy tik następuje po `1 / tickHz` s; puszczenie spustu
lub blokada zeruje zegar tików. Hitstop nie wykonuje zapytań, tików ani ogrzewania.
Ciepło rośnie o `heatPerS × dt`, opóźnia chłodzenie i uruchamia zwykłą blokadę; promień (`beam.active`) gaśnie w tym samym kroku, w którym broń się przegrzewa.
Jeśli w jednym kroku minie kilka okresów tiku, wszystkie są rozliczone w pętli;
tik bez celu (lub z celem poza `rangeM`) zużywa okres bez obrażeń. Wiązka jest
aktywna tylko gdy `triggerHeld` i brak blokady; ciepło dolicza się co krok
z `resetDelay: true`, a `heat_changed` jest emitowane w każdym kroku wiązki.
`weapon_fired` i licznik `shots` oznaczają początek ciągłego strzału (także po
zakończeniu blokady przy trzymanym spuście). Stan `weapon.beam` udostępnia
`active`, `from`, `to`; pozostałe tryby zwracają `null`. Laser wymaga zależności
`castBeam` i `damage`; brak zależności zgłasza błąd przy tworzeniu broni.

`lob` używa istniejącej puli. `gravity` oznacza dodatnie przyspieszenie w dół;
pozycja wynika z prędkości początkowej oraz `−gravity × t² / 2`.
Każdy krok omiata odcinek do nowej pozycji, ograniczony czasem życia.
Trafienie świata, podłogi lub wroga oraz wygaśnięcie czasu wywołują wybuch.
`damage` to obrażenia bezpośrednie, `explosionDamage` to osobne obrażenia obszarowe.
Statusy definicji granatu są przekazywane do wybuchu, dzięki czemu bezpośredni
cel otrzymuje przeciążenie raz. `ProjectileSpec.explode` zawiera `radiusM`,
`damage`, `tags` i opcjonalne `statuses`. Zapytanie kuli obejmuje przecinające ją
hurtboxy, po jednym trafieniu obszarowym na encję, bez mnożnika hurtboxa.
Właściciel jest pomijany; filtr drużyn pozostaje w `DamageSystem`.
Wybuch obejmuje również hurtboxy za przeszkodą w promieniu (bez testu widoczności).
Trafiony bezpośrednio wróg dostaje `damage × multiplier hurtboxa` (statusy granatu
idą tylko w wybuchu), po czym ten sam cel ponownie obrażenia obszarowe
`explosionDamage` (bez `dir`). Kolejność: zwolnienie slotu → trafienie bezpośrednie
→ obrażenia obszarowe po kolei → zdarzenie `explosion`. Rykoszet (jeśli zostały
odbicia) ma pierwszeństwo przed wybuchem przy trafieniu w świat.
Zwolnienie slotu poprzedza emisję obrażeń i zdarzeń, więc handler może bezpiecznie
utworzyć nowy pocisk. Przepełnienie puli i `dispose` usuwają pociski bez wybuchu.
Pociski bez `gravity` i `explode` zachowują dotychczasowy ruch i trafienia.

Wartości startowe (docelowy balans: F2-18):

| Dane                  | Parametry                                                                                                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `beam` / Laser ciągły | 40 DPS, 10 tików/s po 4 obrażenia, zasięg 12 m, 65 ciepła/s; `#gun`, `#laser`.                                                                                                                                  |
| `emp` / Granat EMP    | Półautomat 0,8 Hz, 60 ciepła/strzał, prędkość 12 m/s, czas 2 s, grawitacja 12 m/s², bez rozrzutu; 2 obrażenia bezpośrednie, 8 obszarowych, promień 3,5 m; `#gun`, `#elektrycznosc`; `overload` na 4 s, 2 stosy. |

`BeamRenderer` korzysta z jednego cylindra cyan ze współdzielonym materiałem
gracza, od lufy interpolowanej broni do punktu symulacji. `ExplosionRenderer`
reaguje na `explosion { point, radiusM, owner, tags }`; pula kul magenta rośnie
do promienia zdarzenia i zanika w czasie rzeczywistym. Parametry w `tuning.vfx`
(widoczne w lil-gui): `beamRadiusM = 0.018`, `explosionDurationS = 0.3`,
`explosionOpacity = 0.4`, `maxExplosions = 16`. Pojemność ustalana jest przy
tworzeniu renderera; pełna pula zastępuje najstarszy rozbłysk. `dispose` odpina
zdarzenie, usuwa obiekty i zwalnia własne geometrie i materiały, zachowując
współdzielone materiały palety.

W `weapons-test` komendy `weapon beam` i `weapon emp` wybierają nowe bronie;
dotychczasowe sloty pozostają dostępne. `StatusSystem` krokowany po `DamageSystem`
nakłada przeciążenie z obrażeń EMP. HUD pokazuje identyfikatory statusów i stosy;
query `dummyStatuses` zwraca statusy manekinów, `beam` — stan aktywnej broni.

Kontrola w 30 sekund: otwórz `?scene=weapons-test&debug=1`, wpisz `weapon beam`
i przytrzymaj LPM na pierwszym manekinie: cyan kończy się na celu, HP spada
w tikach, ciepło szybko rośnie do blokady. Puść spust, wpisz `weapon emp`,
kliknij w kierunku manekina: pocisk opada, pojawia się rosnąca kula magenta,
a HUD pokazuje `overload ×2`. Oceń czytelność końca lasera, rytm tików,
szybkość przegrzania i czas rozbłysku.

Testy F2-04: `beamLob.test.ts` (tiki, ciepło, hitstop, aktualny cel, balistyka,
wybuchy od kolizji i czasu, promień, deduplikacja, właściciel, statusy i render),
`weaponsTest.test.ts` (nowe bronie, HUD, zasięg lasera i rzeczywista ściana Rapier).

## Modele broni i błysk wylotu

Podczas [dobycia](hands.md#zamiana-i-kołysanie) karabiny i cięższe kategorie
dłużej wyhamowują. W modelach ze scalonym korpusem `mountBolt` dodaje
prowadnicę z ruchomym zamkiem na lewej ściance. Modele z własnymi ruchomymi
częściami wykorzystują je bezpośrednio. W Pędniku podpora dłoni przesuwa się
razem z pompą, w Paralaksie rozchodzą się osłony, a w Krośnie cofają się oba
czółenka. Łuk rozkłada ramiona i lekko napina cięciwę z prawą dłonią na zaczepie.
Próbny naciąg nie zmienia `Weapon.drawProgress` ani okna idealnego strzału.

Opcjonalne pole `model` w danych broni (`weaponSchema.ts`) wskazuje plik
`public/assets/models/<model>.glb` (blaster, pistol, rifle, scatter, sniper_rifle, beam,
emp_launcher, revolver, smg, mag_crossbow). `FppBlaster` (`src/render/fppBlaster.ts`) ładuje model bieżącej broni przy
`weapon_switched` (cache per model); fallback to `blaster.glb`, potem bryła zastępcza.
Kolor ciepła (`heat_vents`, `heat_cell`) i odrzut działają dla każdego modelu. Arena i
`weapons-test` podają rozwiązywanie modelu (`weaponModelOf`); `weapons-test` emituje
`weapon_switched` i `heat_changed` przy zmianie broni.

Przy `weapon_fired` gracza w węźle `muzzle` modelu na krótko pojawia się cyjanowa gwiazda
(czysto renderowy błysk, bez wpływu na symulację). Czas trwania i rozmiar:
`tuning.weapons.muzzleFlashS` (0,06 s, czas rzeczywisty klatki; widoczny co najmniej
jedną klatkę) i `tuning.weapons.muzzleFlashSize` (m), oba w lil-gui. Test
`tests/unit/weaponModels.test.ts` pilnuje, by każdy plik modelu z danych istniał.

## Weryfikacja

### Ekwipunek areny (F2-15)

Arena tworzy osobną instancję `Weapon` dla każdej pozycji `Loadout.weapons`.
Aktywna dostaje `step(dt, input)` ze spustem LPM (`attack`, tylko gdy w ręku
jest broń). Pozostałe dostają `cool(dt)`:
chłodzenie z tym samym opóźnieniem, odliczanie blokady przegrzania i czasu
do kolejnego strzału, bez `heat_changed` ani strzałów. Metoda zwalnia też spust,
zeruje zegar tików i wyłącza promień; `cool(0)` robi tylko tę dezaktywację.
`vent(amount | 'full')` (F2-17, efekt synergii `cool_weapon`) zdejmuje ciepło od razu;
gdy spadnie do zera, zdejmuje też blokadę przegrzania, i emituje `heat_changed`.
Dotychczasowe zachowanie aktywnej broni pozostaje bez zmian.

Wybór 1–3 zachowuje ciepło per broń i publikuje kolejno `weapon_switched`
(`owner`, id broni, indeks `slot` od 0) oraz `heat_changed` wybranej instancji.
Pusty lub już aktywny slot jest ignorowany. HUD i kolor modelu FPP dostają
wyłącznie ciepło aktywnej broni. Arena ma zależność `castBeam` i renderery
`BeamRenderer`/`ExplosionRenderer` jak poligon; wszystkie bronie mają obecnie
model `FppBlaster`. Reset wraca do pierwszej, zimnej broni zestawu.

Kontrola w 30 sekund: `?scene=arena&loadout=gunner&debug=1`, strzel LPM z karabinu,
wybierz 2 i strzel z rozpraszacza, wróć do 1. Oceń zmianę rytmu i nazwę w HUD;
ciepło schowanej broni powinno spadać po opóźnieniu bez nadpisywania paska.
Testy `weaponCooling.test.ts` i `arenaLoadout.test.ts` sprawdzają ciszę zdarzeń,
blokadę, ponowne wybranie półautomatu, przełączanie, promień i EMP na arenie.

`tests/unit/weapons.test.ts`: walidacja danych, ciepło i opóźnienie, blokada,
tempo ognia, żywe statystyki, deterministyczny rozrzut, prawdziwe sweeps Rapier,
pojedyncze obrażenia i zdarzenia, świat, czas życia, odbicie i pełna pula.
`tests/unit/blasterTest.test.ts`: scena bez sieci, komendy, LPM, respawn i dispose.
`tests/unit/fireModes.test.ts`: dane wszystkich broni, błędne tryby i powtórzone ID,
liczba pocisków i ciepło strzału, semi/auto, przegrzanie, rozrzut dla seeda,
limity i spadek przebicia, pomijanie kolejnych hurtboxów, ściany, statusy,
odbicia, czas życia i ponowne użycie puli także z handlera obrażeń.
`tests/unit/weaponsTest.test.ts`: rejestracja i ładowanie poligonu, sloty,
ciepło per broń, komenda `weapon`, HUD, przebicie rzędu, respawn i sprzątanie.
`tests/e2e/blasterTest.spec.ts`: ładowanie modeli bez błędów, `fire 3` obniża HP,
`overheat` ustawia blokadę; oczekiwanie przez `waitSimSteps` i `SIM_TIMEOUT`.

Ręcznie w 30 sekund: otwórz scenę, wyceluj w środkowy manekin, przytrzymaj LPM,
oceń tempo, czytelność cyan i paska ciepła, blokadę po przegrzaniu oraz powrót
do strzelania. Porównaj `fire 3` i `overheat` w konsoli; oceń pozycję broni
i zmianę koloru otworów chłodzenia podczas ruchu kamery.

## Skiny

Warsztat pozwala przymierzyć każdy skin pasujący do wybranej broni, także przed zakupem lub zdobyciem naszywki. Przycisk pod próbką kupuje lub zakłada skin. „Fabryczny” przywraca oryginalne materiały. Zmiana dotyczy korpusu, chwytu, wykończenia i akcentu świetlnego. Dodatki zachowują własne materiały.

W poligonie `?scene=weapons-test&debug=1` wybierz np. `weapon rifle`, następnie `skin mistrz-rifle` i `skin none`. Porównaj wzór korpusu, zimny emiter oraz wzrost temperatury podczas strzelania. Nieznany identyfikator wypisuje skiny pasujące do aktualnej broni.

## Pola modyfikowane przez dodatki

`recoilScale` (odrzut widoku FPP), `hipSpreadScale` (rozrzut bez celowania, mnożnik
`spreadDeg`; w pełnym celowaniu działa `aimSpreadScale`) i `heatCapacityScale` (mnożnik
pojemności cieplnej). Wszystkie opcjonalne, domyślnie 1.

## System broni B — strzelanie

Dystans pocisku jest sumą odcinków promienia Rapier aż do kontaktu. Między startM i endM obrażenia maleją liniowo do minScale, a następnie mnożone są przez współczynnik strefy. Granaty zachowują własne obrażenia kontaktowe i eksplozję.

Półkąt = (spreadDeg + bloom × współczynnik ADS dla bloom) × współczynnik celowania × współczynnik ruchu. Chodzenie, sprint i lot mnożą rozrzut, a kara zanika liniowo przy dobyciu celownika. Każdy strzał dodaje perShotDeg do limitu maxDeg. Powrót zaczyna się po coolDelayS. M417N w spoczynku ma 2° z biodra i 0,064° w pełnym ADS.

Pion pierwszego strzału mnoży firstShotScale, a poziom losuje strumień RNG broni. Po puszczeniu spustu lub przegrzaniu wraca nieskompensowana część obu osi. W FAMAS jeden klik zleca całą serię, a przegrzanie ją kończy. coolingScale skaluje szybkość chłodzenia, overheatLockScale czas blokady.

Sprawdzenie w 30 s. Na strzelnicy `?scene=range&debug=1` wpisz `weapon rifle`. Oddaj serię w tarczę na 10 m, potem wyceluj przez przyrządy w tarczę na 50 m. Porównaj `query('spread')` i `query('lastHit')`. Komenda `recoil reset` w `weapons-test` cofa nieskompensowany odrzut obu osi.

### Różnice w prowadzeniu karabinów

Tempo i obrażenia pozostały bez zmian. W stałym kroku 60 Hz automaty o podobnym
tempie mogą mieć jednakowy odstęp między strzałami. AR-19 i AUG-A9 mają po pięć
kroków między strzałami, a M417N, AK-94 i ACR-X po sześć. Różnicę czuć także
przy wejściu w celowanie, w ruchu i po puszczeniu spustu.

| Model | Ruch modelu FPP | Rozrzut w marszu × | Powrót po serii (°/s) | Rola w grze |
| --- | ---: | ---: | ---: | --- |
| M417N | 1 | 1,6 | 14 | Punkt odniesienia |
| AR-19 | 0,72 | 1,12 | 21 | Szybka zmiana celu w ruchu |
| AUG-A9 | 0,57 | 1,65 | 14 | Spokojny obraz podczas serii |
| AK-94 | 1,34 | 1,95 | 11 | Wyraźne podbicie w prawo |
| ACR-X | 0,94 | 1,55 | 18 | Krótka przerwa na ostygnięcie |
| QBZ-195 | 0,88 | 1,3 | 17 | Szybka seria w ruchu |
| FAMAS-F3 | 0,82 | 1,5 | 19 | Seria trzech strzałów |
| M260 | 1,12 | 2,25 | 8 | Długi ogień po zatrzymaniu |
| SCAR-X | 1,56 | 2 | 9 | Mocniejsze pojedyncze trafienia |
| SVD-30 | 1,8 | 2,2 | 9 | Półautomat do celowania przez optykę |

`recoilScale` steruje cofnięciem modelu. Ruch kamery i powrót po zwolnieniu
spustu wynikają z `recoil`. Wpływ `moveSpreadScale` zanika w pełnym ADS.
Halny zachowuje właściwości legendarne. Na `?scene=weapons-test&debug=1`
porównaj `weapon ar19` i `weapon m260` podczas ruchu, dla każdego załóż
`ads optic collimator`. Zwolnij PPM po zmianie wyposażenia i wyceluj ponownie.

## Slot 4 — gadżet (B-Z4)

Klawisz 4 (akcja `weapon4`, `Digit4`; bez mapowania na padzie) wybiera **gadżet**: broń kategorii `gadget` (klasa slotu `gadget` w `weaponSlots.ts`). Gadżet jest zawsze ostatni w `loadout.weapons`, nie wystarcza jako jedyna broń (min. jedna palna) i może być tylko jeden (`twoGadgets`). Nowa gra: slot 4 pusty. Starsze zapisy bez gadżetu działają bez zmian; `repairWeaponLoadout` ustawia gadżet na końcu, usuwa nadmiarowe i gadżet bez broni palnej, więc `SAVE_VERSION` nie rośnie.

Gadżet ma jeden ładunek i odnowienie zamiast ciepła (HUD ukrywa wtedy pasek „Ciepło”, a karta w warsztacie pokazuje samo „Gadżet” bez powtórzenia kategorii „Gadżety”; kategoria jest pomijana w każdym slocie, który ma tylko jedną kategorię): pole `chargeCooldownS`. Po strzale broń publikuje `gadget_charge` (pozostały czas co ok. 0,1 s i przy gotowości); HUD rysuje przy ikonie gadżetu pierścień odnowienia (`--cd`), nazwę i pozostałe sekundy. Strzał w trakcie odnowienia nic nie robi. Bot i `runBalance` pomijają gadżety (nie mają tempa strzału).

| Broń                        | `fireMode` | Odnowienie | Efekt                                                                                                                         |
| --------------------------- | ---------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Paralizator PZ-10 `stunner` | `stun`     | 10 s       | łuk do 18 m (cyan + biel), 5 obr., `stunned` 3 s; bossy 0,8 s i raz na 12 s                                                   |
| ER-7 `empPistol`            | `emp`      | 8 s        | stożek 70° do 9 m od wylotu; `tagDamage.#drone` 200 (dron i haker giną), piechota 0, wieżyczki `jammed` 4 s; nie przez ściany |

Dodatki (patrz `weaponModules.md`): Szybki kondensator (10 → 6 s), Cewka łańcuchowa (do 5 celów w 6 m, −15% czasu na kolejnego, nie przez ściany), Przeciążenie cewki (4,5 s, +20 obr.; to samo gniazdo co kondensator), Dalekosiężne elektrody (28 m); Wzmacniacz pola (13 m), Szybkie ładowanie (5 s; to samo gniazdo), Zakłócacz elektroniki (turret i haker `jammed` 6 s, drony do 1,3× promienia poza strefą obrażeń `slowed`), Soczewka kierunkowa (30°, 20 m).

Reakcje wrogów: `stunned` respektują wszyscy (strzelec, dron, medyk, boss); `jammed` na wieżyczce i hakerze przerywa celowanie i serię, a wejście w `aim` jest zablokowane do końca statusu (`gunner.ts`, `drone.ts`). Wizualizacja: `StunArcRenderer` (`gadget_stun_bolt`) i `EmpWaveRenderer` (`gadget_emp_wave`); wartości w `tuning.gadgets`. Scena `weapons-test`: klawisz 4 / `weapon <id>`.

## Legendarne bronie (Klaser)

`source: "legendary"` — broń poza sklepem i dropem, zdobywana kompletem 16 fragmentów w Klaserze. Nowe pola: `noOverheat`, `piercesBlockers`, `headKillBeam` (pociski) i `singularity` (`lob`, Grawiton). Szczegóły: `docs/systems/klaser.md`.

## Pędnik i Paralaksa

### Pędnik (`kineticScatter`, poziom 4, 245 NOX)

Każdy metr ruchu w poziomie napełnia jeden z pięciu pasków na tylnej płycie. Ładunek zostaje po zatrzymaniu. Przy pełnej energii obrażenia sześciu impulsów rosną z 66 do 145,2, a półkąt rozrzutu maleje z 6° do 2,7°. Zmiana jest liniowa. Salwa generuje 26 ciepła. Przy 1,4 salwy/s do pełnego ładowania między strzałami potrzeba średnio 7 m/s. Warto przeplatać uniki z krótkim celowaniem. Dławik dalej zwęża wiązkę. Raport `balance.md` mierzy strzelanie z miejsca.

Samo skakanie i skoki współrzędnych ponad próg `momentum.maxSpeed` nie dodają energii. Dopiero udany strzał zużywa ładunek. Model cofa łoże wraz z lewą dłonią i wraca do pozycji wyjściowej. W pełnym przybliżeniu ręka dalej pracuje, a linia celowania pozostaje pozioma.

### Paralaksa (`parallax`, poziom 5, 295 NOX)

Pierwszy impuls zadaje 32 obrażenia. Po 63% odstępu między strzałami (bazowo około 0,38 s) drugi leci z aktualnego położenia w punkt wyznaczony przy naciśnięciu spustu. Zadaje 51,2 obrażeń. Liczy się miejsce w świecie, więc ruchomy przeciwnik może zejść z toru, a przeszkoda zatrzyma echo. Przeciw grupie można po strzale zejść w bok i ustawić drugiego wroga na drodze do zaznaczonego miejsca. W warsztacie obrażenia obejmują parę impulsów.

Jedna para kosztuje 19 ciepła i jedno użycie amunicji. Echo dziedziczy mnożnik obrażeń, bez ponownego pobrania premii talentów ani drugiego wybuchu z perku. Obrót dysku i rozsunięcie pierścieni sygnalizują odstęp do echa. Zmiana broni, śmierć lub reset kasują oczekujące echo oraz energię Pędnika.

### Kontrola w grze

W `?scene=weapons-test&debug=1` użyj `weapon kineticScatter`. Przebiegnij pięć metrów, wyceluj i strzel. Sprawdź paski, skupienie salwy i powrót dłoni. Następnie wpisz `weapon parallax` i tuż po strzale w manekina wykonaj krok w bok. Sprawdź dwa trafienia, jeden koszt ciepła i przerwanie echa po zmianie broni. Warianty z optyką można sprawdzić przez `ads optic collimator` lub `ads optic holo`.

### Krosno (`loom`, poziom 5, 330 NOX)

Pierwsza igła zostawia świecący zaczep w miejscu uderzenia. Druga spina go z następnym punktem. Trafienie wroga także stawia zaczep, który pozostaje w miejscu po odejściu celu. Przy przeszkodzie lub odstępie poza zakresem 1,25–14 m nowy punkt staje się początkiem kolejnej pary. Każda igła kosztuje 17 ciepła i zadaje 28 obrażeń bezpośrednio. Wkład igieł w obrażenia pułapki uwzględnia modyfikatory obu strzałów. Jedna igła daje najwyżej jeden zaczep, także przy przebiciu i rykoszecie.

Nić zadaje po 91 obrażeń każdemu przecinającemu ją wrogowi, raz na cel. Sojusznicy i gracz przechodzą bez obrażeń. Pułapka działa 9 s także po schowaniu broni. Czwarta aktywna nić zastępuje najstarszą. Niepołączony zaczep wygasa po 9 s. Warsztat i raport stacjonarny pokazują obrażenia bezpośrednie, bo skuteczność pułapki zależy od trasy przeciwników.

W `?scene=weapons-test&debug=1` wpisz `weapon loom`. Strzel w podłogę, zrób kilka kroków w bok i ponów strzał. Zwróć uwagę na naprzemienną pracę bębnów, zmianę lampki i sygnał połączenia. Wybierz inny slot i sprawdź, czy nić nadal działa.
