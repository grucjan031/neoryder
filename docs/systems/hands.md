# Przedmiot w ręku

Łukomiot i granatnik kasetowy korzystają z dwuręcznych póz `gripRifle`, `gripRifleFire` i `supportRifle`. Węzeł `support` leży pod przednią częścią korpusu, odpowiednio 18 i 20 cm przed początkiem lokalnej osi broni. Współrzędne przyrządów i przesunięcia dłoni określa JSON każdej broni.

Kod symulacji: `src/combat/heldItem.ts`. Scena: `?scene=arena&loadout=gunner&debug=1`.
Gracz trzyma jeden przedmiot: ostrze plazmowe (`blade`) albo broń z wybranego
slotu (`gun`). Moce F/E pozostają niezależne od tego wyboru.

## Sterowanie i zamiana

- LPM (`attack`): ostrze — dotychczasowe combo, ciężki atak i dash-cięcie;
  broń — spust trzymany przez cały czas przytrzymania LPM.
  Klik krótszy niż krok symulacji (`pressed` bez `held`) naciska spust na jeden krok.
- R (`swap`): zamiana ostrze/broń. Trwa `tuning.hands.swapS` (0,24 s czasu
  gracza). Nowy klik LPM podczas trwającej zamiany kończy ją wcześniej.
  W tym samym kroku z `dt > 0` atak trafia już do wybranego przedmiotu.
  Klik równoczesny z rozpoczęciem zmiany i samo trzymanie przycisku jej
  nie skracają. Wtedy spust wraca w kroku po zakończeniu zamiany.
- Zamiana broń → ostrze rusza od razu (nie czeka na nic), a ostrze → broń
  startuje w pierwszym kroku z `dt > 0`, w którym ostrze nie jest zajęte. Zajęte
  = stan ostrza inny niż `idle` i `throwing` (`bladeBusy` podaje scena; Arena
  i RoomScene używają tego samego `HeldItem`). Zamiana ostrze → broń czeka na `idle`. Inne stany ostrza są zajęte, poza
  `throwing`: lot ostrza nie blokuje zamiany. Żądanie czeka
  na koniec ruchu ostrza i nie wygasa, bo slot i HUD przełączają się od razu.
  W tym czasie kliknięcia ataku nie przedłużają serii cięć; klawisz 1 odwołuje
  żądanie. Hitstop zatrzymuje zegary,
  ale pozwala zapamiętać naciśnięcie R. Kolejne żądania w trwającej zamianie
  nie rozpoczynają nowej zamiany.
- PPM (`block`) w trakcie zamiany natychmiast przywraca ostrze, anuluje zamianę
  i bufor, przekazuje blok do ostrza w tym samym kroku. Z bronią palną w ręce (bez
  zamiany) PPM to celowanie — patrz niżej.
- Celowanie (ADS, S0-07): z bronią palną w ręce (poza zamianą) PPM to celowanie
  (akcja `aim`, opcjonalnie też klawisz), a nie blok — nie wymusza ostrza. Liczby w
  `tuning.player.aim`: wejście 0,18 s, wyjście 0,15 s, FOV × 0,72 (broń może mieć
  `aimFovScale`, snajperka 0,45), czułość × 0,7, ruch × 0,6 (`StatModifier` źródła `aim`),
  brak sprintu, rozrzut × 0,4, odrzut broni w widoku × 0,7, broń przy oku, węższy celownik.
  Celowanie kończą: przełączenie broni (ponowne wciśnięcie PPM), przegrzanie, dash, zamiana
  na ostrze, ŚPM i śmierć; puszczenie wejścia przy pauzie/utracie fokusu kończy je w następnym
  kroku. Żeby blokować z bronią, przełącz na ostrze (R).
  Mechanika: wejściem celowania jest `aim` albo `block` (PPM). `aimT` rośnie liniowo
  w czasie `aim.inS × aimInScale` (skala z definicji broni na arenie, w pokoju
  i w `weapons-test`) i maleje w `aim.outS`. Wartość widoczna dla reszty gry
  `aim = smoothstep(aimT)`. Celowanie trwa, gdy broń jest w ręku, nie trwa zamiana,
  wejście jest trzymane, brak zatrzasku i scena zezwala (`canAim`: stan `playing`,
  broń nieprzegrzana, `dashS <= 0`). Zatrzask (`aimLatch`) po przerwaniu celowania
  przez zmianę broni, `cancelAim()` (śmierć/reset) albo puszczenie wejścia wymaga
  puszczenia przycisku przed ponownym celowaniem. `aim` zasila: rozrzut broni,
  FOV (`aimFovScale` broni, wartość domyślna `aim.fovScale`), czułość
  (`1 + (aim.sensitivity × aimSensitivityScale − 1) × aim`), mnożnik `moveSpeed`
  (`1 + (aim.moveSpeed − 1) × aim`, `StatModifier` źródła `aim`) i render
  (poza broni między `POSE` a `AIM_POSE`, odrzut × `aim.recoil`).
  Kamera, ręce, winieta i celownik dostają wspólną próbkę `renderAim(alpha)`
  między poprzednim i obecnym krokiem. Symulacja korzysta z bieżącego `aim`.
- Środkowy przycisk (`bladeThrow`) analogicznie natychmiast przywraca ostrze
  i przekazuje rzut. Zasady dostępności rzutu i bloku w samym ostrzu pozostają
  takie jak w module walki wręcz.
- 1 (`weapon1`): slot walki wręcz — `HeldItem.requestBlade()`, zamiana na ostrze
  jak przy R; z ostrzem w ręce nic nie robi.
- 2/3 (`weapon2`, `weapon3`): broń główna i podręczna (albo druga główna z perkiem),
  rozkład slotów w [weapons.md](weapons.md#sloty-123-i-kategorie-broni). Scena wywołuje
  `selectWeapon` i `HeldItem.requestGun()`; pusty slot jest ignorowany.
  Przy zmianie broni palnej slot działa od razu. Model zmienia się pod kadrem. Ponowny
  klawisz aktywnej broni jej nie chowa.

`HeldItem.step` zwraca `bladeInput` i `triggerHeld`. Przy broni usuwa
`attack/block/bladeThrow` z held, pressed i released kopii wejścia ostrza.
Pozostałe akcje przechodzą dalej. Nietrzymana broń jest krokowana przez
`Weapon.cool`, więc stygnie i przerywa wiązkę; nie strzela. Ostrze w locie
nadal symuluje lot przy broni w ręku.

## Dane, zdarzenia i widok

Loadout przyjmuje opcjonalne `startHeld: 'blade' | 'gun'`, domyślnie `blade`.
`gunner`, `stormGunner` i `resonancePistolero` zaczynają z `gun`. Reset areny
przywraca tę wartość i czyści zamianę oraz bufor.

Wszystkie liczby z `tuning.hands` są dostępne w lil-gui. Po ukończeniu zamiany,
natychmiastowym przywróceniu ostrza oraz resecie moduł emituje
`held_item_changed: { owner, held, weapon }`. `weapon` to id wybranego slotu
przy broni, `null` przy ostrzu; id pochodzi z `weapon_switched` właściciela.
`dispose()` odpina ten nasłuch.

`Arena.heldView()` i `query('heldItem')` udostępniają `{ held, target, swapping,
swapT }`. Postęp zamiany wynosi 0..1, a poza zamianą 1. Pierwsza połowa pokazuje
przedmiot źródłowy, druga docelowy. Model ostrza FPP jest ukryty w locie,
a pusta prawa dłoń pozostaje widoczna. Przedmioty i dłonie FPP są ukryte poza
stanem `playing`. HUD przygasza blok broni przy
ostrzu na podstawie zdarzenia. Komenda debug `hold blade|gun` ustawia rękę
natychmiast i kasuje bufor/zamianę.

## Render przegubowych dłoni

### Model rąk — ramię kuriera (od nowa 2026-12-28)

Model buduje `tools/blender/player_arm.py` (woła go też `build_player_arm` w `build_assets.py`):

1. bryła z pola odległości 1 mm: dłoń z dotychczasowej rękawicy (`hand_base`), na niej płytki
   palców i grzbietu, harmonijka nadgarstka, karwasz z płytami i śrubami, fałdy rękawa, łokieć;
2. siatka gry `tactical_glove` (ok. 10 tys. trójkątów) z jednym atlasem;
3. mapa normalnych wypieczona z bryły, kolor liczony na teksel z tej samej listy części
   (`PANELS`), razem z cieniem zagłębień: `public/assets/textures/arm/{arm,arm_normal}.webp`.

`blender -b --python tools/blender/player_arm.py` robi całość (ok. 1,5 min);
`-- --assemble` składa same GLB, `-- --preview KATALOG` robi podglądy. Po zmianie
`socketPosition` w `bladeGrip.json` wystarczy `--assemble`.

- **Kontrakt GLB** (`player_arm GLB contract` w `tests/unit/handRig.test.ts`): 19 kości (dawne 18
  i `upperarm` od łokcia), jedyna skinowana siatka `tactical_glove`, dawne nazwy gniazd,
  6–12 tys. trójkątów. Świecące części (`wrist_light`, `bracer_light`, `dorsal_trace` cyan,
  `resonance_core` magenta) są osobne, reszta detalu siedzi w siatce i teksturze.
- **Materiał** (`fppMaterials.ts`, powierzchnia `glove`): mapy wchodzą po wczytaniu, bez nich zostaje
  jednolity kolor. Poświata ostrza barwi teksturę, zamiast ją zalewać turkusem.

### Ręka jako część ciała

`HandRig.reach(camera)` (dla ostrza i broni przez trzeci argument `placeAt`) zostawia dłoń dokładnie
na przedmiocie, a przedramię i ramię układa do barku poza kadrem. Bark, kierunek łokcia, długości
i granica zgięcia nadgarstka są w `tuning.hands.arm`. Rękaw zawsze kończy się za kamerą, więc
w żadnej pozie nie widać uciętego kawałka ręki. Test „ręka jako część ciała” sprawdza to dla
spoczynku, gardy, ładowania, wszystkich cięć i kontry.

`src/data/hands/bladeGrip.json` zawiera liczby wspólne dla gry i podglądów:

- `socketPosition`: `[0, 0.039, -0.08544]` m względem roota dłoni — rękojeść
  jest o 3,2 mm bliżej wnętrza dłoni, między kciukiem a zgiętymi palcami.
  Blender zapisuje gniazdo w obu GLB; po zmianie tej wartości przebuduj modele.
- Dla kija i bliźniaczych ostrzy `idlePosition`: `[0.24, -0.30, -0.40]` m w układzie kamery — o 4 cm niżej.
- `idleRotation`: `[0.923, -0.477, 1.09]` rad Euler **YXZ** — dawna poza
  `[0.9, -0.7, 0.8]` obrócona w układzie kamery o 0,16 rad wokół osi widzenia
  (czubek ku środkowi) i o 0,08 rad do przodu. Na ekranie ostrze pochyla się
  o kilka stopni ku środkowi kadru zamiast na zewnątrz; ręka nadal wchodzi z prawego
  dolnego rogu. Test `handRig.test.ts` mierzy to pochylenie w rzucie perspektywicznym.
- `twoHandPosition` i `twoHandRotation` określają spoczynek pojedynczego ostrza,
  a `twoHandBlockPosition` i `twoHandBlockRotation` gardę (metry, radiany YXZ).
  Ostrze w spoczynku idzie ukośnie w górę po prawej stronie celownika.
  Prawa dłoń leży przy emiterze, lewa 8,8 cm niżej (`supportOffsetM`).
  Rozstaw i kąt (`supportRollRad`) pozostają stałe. Oba łokcie schodzą poniżej
  nadgarstków. Kciuki zamykają chwyt z przeciwnych stron.
- `twoHandSwings` zawiera początek, środek i koniec każdego cięcia jako pary
  pozycji i obrotu YXZ. Obie dłonie poruszają się razem z rękojeścią.
  Osobne pozy mają dash-cięcie i rozbicie gardy (`twoHandDash`, `twoHandBroken`).
- `offhandDropM`: `0.02` m — lewy chwyt bliźniaczych jest lustrzany i niższy.

Dane waliduje zod w `src/render/handPoses.ts`; `FppBlade` używa ich dla
`plasmaBlade`, `staffBlade` i `twinBlades`. `HandRig` używa tej samej pozycji
gniazda w modelu zastępczym. Kąty palców pozostają w `handPoses.json`.

Pozy chwytów dobrano pomiarem w Blenderze: dłoń dosuwana wnętrzem do boku
rękojeści (luz 0,5 mm), palce zamykane staw po stawie do kontaktu, potem lokalny
szlif kątów. `gripBlade` obejmuje rękojeść `plasmaBlade` (luz do 5 mm), w `twinBlades`
wnika najwyżej ok. 2 mm.

#### Chwyt dopasowany do broni (pole `grip`)

Każda broń w `src/data/weapons/*.json` ma pole `grip` (schemat `weaponGripSchema`
w `src/combat/weapons/weaponSchema.ts`):

```json
"grip": {
  "offset": [0.0003, -0.014, 0.032],
  "pose": "gripRifle",
  "firePose": "gripRifleFire",
  "support": { "offset": [0.0165, 0.0024, 0.0001], "pose": "supportRifle" }
}
```

- `offset` / `rotation` (opcjonalny, rad, Euler XYZ jak Three.js) — położenie gniazda
  `socket_gun` prawej dłoni w układzie modelu broni (m, osie glTF). `FppBlaster`
  stawia dłoń `placeAt(M_grip, 'socket_gun')` zamiast w początku modelu.
- `pose` / `firePose` — pozy z `handPoses.json` dla chwytu i strzału (mieszane
  odrzutem jak dawniej `gripGun` → `gripGunFire`).
- `support` — dłoń podpierająca: `offset`/`rotation` gniazda `socket_support`
  (w pozie dłoni) w układzie macierzy węzła `support` **po** stałych
  `TWO_HAND_SUPPORT_*` i poza (`supportPose` przekazywana do `FppOffhand`). Brak
  pola = `support`. Kierunek przedramienia zostaje taki jak bez korekty (łokieć pod
  dolną krawędzią kadru): dane tylko przesuwają dłoń (do 5 cm wzdłuż łoża i w pionie)
  i zginają nadgarstek w pozie (kość `wrist`, do 0,3 rad); `rotation` jest wtedy
  dokładnie kompensacją zgięcia, a nie obrotem ręki. Pilnuje tego test
  `tests/unit/supportForearm.test.ts`: łokieć (najdalszy narożnik bboxu `plate_bracer`)
  w kadrze gry (FOV `tuning.camera.fov`, 16:9, spoczynek i celowanie) ma NDC y < −1
  albo leży w lewym dolnym rogu, a rzut rękawa zajmuje najwyżej 25% szerokości kadru.
- Chwyt wybiera się po nazwie wyświetlanego modelu (`weaponGripOfModel`), więc zastępczy
  `blaster.glb` dostaje chwyt blastera; bryła zastępcza bez modelu — chwyt domyślny
  (gniazdo w początku, `gripGun`/`gripGunFire`, `support`). Nieznana nazwa pozy też
  wraca do domyślnej; test `weaponGrip.test.ts` pilnuje, by wszystkie istniały.

Pozy: `gripGun`/`gripGunFire` (blaster), `gripPistol`, `gripRifle`, `gripScatter`,
`gripSniper`, `gripBeam`, `gripEmp` (+ `…Fire`), `supportRifle`, `supportScatter`,
`supportSniper`, `supportBeam`, `supportEmp`, `supportPistol`. Pozy kadru (`POSE`, `TWO_HAND_POSE`,
`AIM_POSE`, `TWO_HAND_SUPPORT_*`), położenie broni w kadrze i ruch są bez zmian —
przesuwa się tylko dłoń względem broni. Pistolet i blaster trzymane są oburącz:
lewa dłoń (`supportPistol`, palce zawinięte) obejmuje rękojeść z przodu i od lewej,
na prawej dłoni, a przedramię schodzi skosem w lewy dół kadru (`grip.support` w
`pistol.json` / `blaster.json`; blaster ma węzeł `support` 2 cm niżej, stąd wyższe `offset.y`).

Limit zgięcia nadgarstków w tych chwytach i przy ostrzu wynosi 0,68 rad
(`tuning.hands.arm.gripWristMaxRad`). Przy geście mocy przejście do ogólnego
limitu przebiega wraz ze zmianą pozy. W chwycie pistoletowym palce lewej ręki
otaczają prawą od przodu, wskazujący leży ponad małym palcem. Prawy kciuk
obejmuje tył chwytu. Przy strzale zgina się tylko prawy palec wskazujący.
Test `weaponGrip.test.ts` sprawdza położenia kości w układzie broni z biodra i przy celowaniu.

Wynik pomiaru dla wcześniejszej kalibracji (mm; ujemne = przenikanie; luz liczony na paliczkach środkowego,
serdecznego, małego i dystalnym wskazującego oraz `thumb_2/3`):

| Broń           | prawa: min / maks. luz | wskazujący do spustu  | lewa: min / maks. luz |
| -------------- | ---------------------- | --------------------- | --------------------- |
| `pistol`       | +0,5 / 2,5             | 2,7                   | —                     |
| `blaster`      | −0,2 / 2,4             | ok. 7 (pod kabłąkiem) | —                     |
| `rifle`        | −0,3 / 4,5             | 1,2                   | −0,4 / 14,8           |
| `scatter`      | −0,9 / 3,2             | 0 (przód chwytu)      | −1,2 / 12,6           |
| `sniper_rifle` | +0,4 / 3,3             | 1,2                   | −0,5 / 12,0           |
| `beam`         | −0,4 / 2,6             | 0,9                   | −0,2 / 5,9            |
| `emp_launcher` | −0,6 / 7,7 (kciuk)     | 10,7 (przód chwytu)   | −0,6 / 9,6            |

Spusty pistoletu i blastera są schowane w kabłąku, a `scatter` i `emp_launcher`
— w chwycie; wtedy wskazujący leży pod kabłąkiem / na przedniej krawędzi chwytu
tuż pod komorą. Pozy `…Fire` dociskają wskazujący (chwilowo do ok. 3 mm w bryłę).
Dłoń podpierająca leży pod łożem z palcami wzdłuż niego i dociśniętymi opuszkami;
przy zachowanym kierunku przedramienia palce nie owijają łoża w poprzek. Największe
luzy (lewa kolumna, maks.) są na kciuku (do ok. 15 mm), paliczkach bliższych
wskazującego i małego (w `scatter` wskazujący do 24 mm, środkowy do 11 mm). Gniazda w GLB: `socket_gun` `(0.040, 0.0425, -0.094)`,
`socket_support` `(0.0042, 0.0215, -0.1032)`; bryła zastępcza w `handRig.ts`
ma te same gniazda, `palm_center` i `resonance_core`.

Budowanie: `--only player_arm_L,player_arm_R`; komplet podglądów:
`--only hand_previews`. W `tools/blender/previews/` pliki
`*_before.png` (np. `player_arm_R_before.png`, `hand_grip_pistol_before.png`)
są kopiami stanu przed szlifem rękawicy. Porównuj je z plikami bez przyrostka.
Zbliżenia: `hand_dorsal_detail.png`, `hand_palm_detail.png`, `hand_wrist_detail.png`,
`hand_fist_side.png`, `hand_fist_front.png`, `hand_fpp_view_detail.png` (chwyt
pistoletu od strony kamery gry). Podgląd lewej dłoni na karabinie stosuje te same
przesunięcie i obroty co `FppBlaster.supportMatrix()`. Dodatkowo
`hand_fpp_plasmaBlade.png`, `hand_fpp_staffBlade.png`, `hand_fpp_twinBlades.png`
pokazują tę samą pozę co gra (kamera 70°, 16:9, bez efektów gry), a
`hand_grip_<wariant>_detail.png` pokazują zamknięcie chwytu. Podglądy broni palnej
kontrolują zachowanie dotychczasowego chwytu po pogrubieniu dłoni.

`src/render/handRig.ts` ładuje `player_arm_R.glb` i `player_arm_L.glb` przez
wspólny cache z `applyStyle`. Każda instancja klonuje hierarchię przegubów;
geometria i materiały stylu pozostają współdzielone. Brak pliku albo
`loadModels=false` daje prostą bryłę z taką samą hierarchią nazw i gniazdami.
Kod działa również w testach bez DOM. Zwolnienie dłoni nie zwalnia zasobów cache.

`handPoses.ts` waliduje `src/data/hands/handPoses.json` przez zod: wymagane są
`relaxed`, `open`, `fist`, `gripBlade`, `gripGun`, `gripGunFire`, `support`;
nieznane nazwy węzłów i niefinitywne kąty są błędem. Kąty są w radianach Euler
XYZ. Docelowy kwaternion to `q_rest × q_pose`; `setPose(from, to, t)` miesza
kwaterniony slerpem i przywraca spoczynek pominiętym węzłom, bez kumulacji obrotu.

`socketMatrix(name)` zwraca transformację gniazda względem root dłoni.
Przypięcie liczymy jako `M_hand = M_item × inverse(M_socket)`. Prawa dłoń
ostrza używa `socket_blade` i `gripBlade`. Przy bliźniaczych druga dłoń korzysta
z modelu L i jego gniazda; ujemna skala dotyczy wyłącznie modelu lewego ostrza.
W locie ostrza prawa dłoń zostaje w spoczynkowym położeniu ostrza z pozą `open`.
Podczas całej aktywnej fazy obrotu dwustronnego ostrza dłoń jest ukryta.

Broń palna jest po prawej, przy pozycji `[0.23, -0.17, -0.41]` (`POSE` w `fppBlaster.ts`) w układzie
kamery. Prawa dłoń używa `socket_gun` i pozy z pola `grip` bieżącego modelu
(domyślnie `gripGun`); `weapon_fired` właściciela przełącza ją w pozę strzału,
z powrotem razem z zanikiem odrzutu. Węzeł `support` aktualnego modelu broni
(z `grip.support`) wyznacza położenie lewej dłoni (`socket_support`, poza z
`grip.support.pose`, domyślnie `support`). Gdy węzła nie ma, lewa dłoń nie podpiera broni.

Cały viewmodel jest na osobnej warstwie i rysowany drugim przebiegiem z ściśniętą głębią, więc przedmiot i ręce nie wchodzą w ściany ani wrogów (szczegóły: `docs/systems/render.md`, „Viewmodel zawsze na wierzchu”).

### Wygląd przedmiotów FPP (czysto wizualny)

V lub przytrzymanie Y na padzie uruchamia oglądanie przedmiotu. Gracz unosi
blaster, pokazuje oba boki i wylot lufy, a ostrze obraca wokół rękojeści.
Ponowne wciśnięcie po połowie animacji zaczyna ją od początku. Strzał, zamach,
celowanie i zamiana przedmiotu płynnie przywracają zwykłą pozę. Czas, punkt
obrotu i klatki obu animacji można stroić w panelu `hands.inspect`.

- **Materiały** (`src/render/fppMaterials.ts`): broń, rękojeści, rękawica i karwasz nie używają
  współdzielonego `mat_interactive` (w motywie neon jest jasny), tylko własnych materiałów toon
  po nazwie węzła: `frame`/`hilt`/`plate_*` grafitowy pancerz, `trim*` stal, `grip*` guma,
  `tactical_glove` rękawica. Każdy ma chłodną krawędź światła (rim) i miękkie kolano jasności
  (najwyżej ok. 1,8× albedo), żeby lampy miasta tuż przy kamerze nie przepalały broni do bieli.
- **Ostrze** (`src/render/fppBladeFx.ts`): `blade_core` jest zwężony i jasnocyjanowy, wzdłuż
  ostrza leży addytywna poświata zwrócona do kamery (pulsuje), u emitera rozbłysk, a w aktywnej
  fazie cięcia (lekkie, ciężkie, prowadząca dłoń bliźniaczych) smuga w układzie kamery
  (próbki żyją 0,13 s). Efekty mają `noOutline` i bloom; żadnych dodatkowych świateł punktowych.
- **Broń palna**: błysk wylotu to addytywna gwiazda, miękki biały rdzeń i dwa skrzyżowane płatki
  wzdłuż lufy, z losowym obrotem przy każdym strzale. Ciepło przechodzi z cyanu w biel
  rozgrzanego metalu (nie w czerwień, zarezerwowaną dla wrogów); przegrzanie pulsuje między
  bielą a przygaszonym cyanem, a wylot świeci poświatą zależną od ciepła.
- **Pociski i wiązka**: bełt gracza (smukły, z grubszą głowicą) z addytywną otoczką; wiązka
  `beam` ma biały rdzeń, cyjanową warstwę i dwie drgające poświaty; rzucone ostrze ma biały
  rdzeń z poświatą. Wszystkie bez konturu (kontur na cienkich bryłach rysował czarne kreski).
- **Pozy**: blok trzyma ostrze ukośnie przez kadr (rękojeść z prawego dołu, czubek w lewym
  górnym rogu, środek ekranu wolny). Kij (`staffBlade`) w spoczynku i ładowaniu jest blisko
  kamery, a wysuwa się o 0,2 m tylko na obrót (dłoń jest wtedy ukryta), więc koniec rękawa
  nie wchodzi w kadr.

Bronie dwuręczne (węzeł `support` przed chwytem: rifle, scatter, sniper_rifle, beam, emp_launcher) mają osobną pozę `TWO_HAND_POSE` (pos 0.15, -0.27, -0.45; rot X 0.1, Y 0.11, Z -0.15: lufa wzdłuż kierunku patrzenia, lekki przechył; dalej od kamery przedramię lewej dłoni kończyłoby się w kadrze) i lewą dłoń obróconą o `TWO_HAND_SUPPORT_YAW` oraz pochyloną o `TWO_HAND_SUPPORT_PITCH` (0.8), tak by przedramię wchodziło od lewego dołu kadru i wychodziło poza dolną krawędź (stałe w `src/render/fppBlaster.ts`). Prawa dłoń na chwycie jest w większości zasłonięta przez model broni (widać palce).

### Gest mocy i wolna lewa dłoń

Przy pojedynczym ostrzu (także żywiołowym) `FppOffhand` utrzymuje chwyt oburącz
podczas cięć, gardy i inspekcji. Do gestu puszcza rękojeść i wraca do jej bieżącej pozycji.
W locie ostrza i przy kiju lewa ręka jest widoczna tylko podczas gestu.
`power_used` właściciela wyzwala gest `open`: szybkie wysunięcie dłoni,
następnie wolniejszy powrót w czasie `castS` czasu klatki. Przy broni lewa
dłoń płynnie opuszcza `support` i wraca do jego aktualnej transformacji.
Bez `support` pojawia się tylko na czas gestu. Przy trzymanych bliźniaczych
ostrzach wolna dłoń i gest są wyłączone. `resonance_core` i dodatkowy blask
na `palm_center` wzmacniają magentę; materiał jest własny dla instancji,
więc gest nie zmienia materiałów innych obiektów. Po zakończeniu wraca jasność
spoczynkowa i kolor cyan. Nasłuch zdarzenia jest odpinany w `dispose()`.

### Animacje ostrza

Pozy i łuki są w `src/render/bladePoses.ts`: poza to położenie rękojeści i kierunek klingi, a skręt dłoni
wynika z położenia łokcia. Cięcie ma zamach, środek i koniec (łuk po krzywej), potem krótki rozpęd
w tę samą stronę i powrót do postawy. Fazy jednego cięcia przechodzą bez dodatkowego
wygładzania. Ciężki atak po puszczeniu LPM utrzymuje zamach i rusza z zatrzymania. Osobne ruchy mają: kontra (pchnięcie), dash-cięcie, rozbita
garda i rzut. Przy zmianie ruchu różnica między pozą z ekranu a nową wygasa w 0,04–0,16 s, więc nic
nie przeskakuje. Po parowaniu klinga odskakuje na przemian w lewo i w prawo (mocniej po idealnym),
cios na gardę cofa ją ku graczowi, a gotowa kontra rozjaśnia ostrze. Liczby: `tuning.hands.swing`.

### Odrzut broni palnej

Po strzale broń najpierw cofa się, lufa podnosi się z lekkim opóźnieniem,
a powrót przechodzi nieznacznie przez punkt spoczynku. Tłumienie i amplitudy
ustawia `tuning.weapons.viewRecoil`. W pełnym ADS znika podrzut kątowy.
Ruch jest kosmetyczny i nie zmienia toru pocisku.

### Zamiana i kołysanie

`FppEquip` zaczyna pierwsze dobycie w pierwszej widocznej klatce. Trwa ono
0,78 s. Ograniczony ruch pomija dłuższe wejście i zmniejsza obrót oraz ruch na boki.
Przy R pierwsza połowa `swapT` opuszcza przedmiot z dłońmi przez 0,12 s.
W połowie zmienia się widoczny przedmiot. Druga połowa rozpoczyna dobycie.
Końcówka animacji korzysta z czasu klatki i nie opóźnia ataku. Przy zmianie
między broniami palnymi chowanie trwa 0,105 s. Jeśli model jeszcze się ładuje,
czeka pod dolną krawędzią. Oba chwyty i model zmieniają się razem.

Dobycie bojowe trwa 0,175–0,315 s zależnie od ciężaru kategorii. Z chowaniem
całość zajmuje ok. 0,28–0,44 s. Strzał, napinanie łuku, celowanie, ruch ostrza
i inspekcja przejmują pozę bez oczekiwania na koniec animacji. Wspólną macierz
ruchu nakłada `FppMotion`. Położenie palców i podpory nadal wyznacza model.
Zegar widoku nie trafia do replay. O przerwaniu zamiany przez LPM rozstrzyga
`HeldItem.step` na podstawie zapisanego wejścia.

Profile, położenie zamka w mm względem modelu i wymiary części zawiera
`src/data/hands/equip.json`. Schemat zod i przebieg animacji są w
`src/render/fppEquip.ts`. Czasy i amplitudy ustawia `tuning.hands.equip`.
Przy dobyciu ostrza poza `looseBlade` utrzymuje kciuk na rękojeści,
gdy pozostałe palce się domykają. Rzut nadal korzysta z otwartej dłoni.
Test `fppEquip.test.ts` sprawdza gniazda oraz luz na osi rękojeści na siatkach GLB.
Zapłon wykorzystuje próbkę `bladeReturn`, pierwsze dobycie broni `weaponSwitch`.
Kolejne zmiany broni korzystają z dotychczasowych reguł audio.

Sway reaguje na różnicę yaw/pitch kamery między klatkami, ze sprężynowym
powrotem i ograniczeniem kąta. Bob ma amplitudę zależną od prędkości poziomej
gracza, wygładzoną także po zatrzymaniu. Kod nie zmienia kamery ani symulacji;
odrzut i gest mogą działać w hitstopie. `arena`, `RoomScene` (pokoje runu),
`melee-test` i `weapons-test` używają wspólnego `FppViewModel`, który posiada
`FppBlade`, `FppBlaster`, `FppOffhand`, `FppEquip` i `FppMotion`. Scena wywołuje jego
`place()` raz na klatkę.
RoomScene korzysta z tego samego gestu mocy, zamiany i kołysania co Arena.

| Parametry `tuning.hands`                             | Znaczenie                                                                 |
| ---------------------------------------------------- | ------------------------------------------------------------------------- |
| `swapS`                                              | Zegar symulacji zamiany, 0,24 s                                           |
| `swapDropM`, `swapAngle`                             | Opad i pochylenie przy zamianie, 0,8 m / −0,8 rad                         |
| `castS`, `castGlow`                                  | Bazowy czas gestu 0,35 s, przyrost jasności ×3                            |
| `swayAmount`, `swayMax`, `swayReturn`                | Reakcja na obrót, limit w radianach, sztywność powrotu                    |
| `bobAmount`, `bobFrequency`, `bobSpeed`, `bobReturn` | Amplituda w m, faza na metr ruchu, prędkość pełnej amplitudy, wygładzanie |

Każdy spell ma własny gest lewej ręki w `src/data/hands/spellGestures.json` (`src/render/spellGestures.ts`):
zamach i wyrzut z pozycją, obrotem i pozą palców, mnożnik czasu `scale` oraz fazy `windEnd`, `outAt`,
`holdUntil`. `sustain` trzyma rękę wyciągniętą, dopóki Chwyt trzyma cel. Moc bez wpisu dostaje gest `push`.

Spoczynkowa pozycja ostrza i jego chwyt są w `src/data/hands/bladeGrip.json`.
Pozostałe pozy walki są na górze `fppBlade.ts`, pozy broni i wolnej dłoni
w `fppBlaster.ts`, `fppOffhand.ts`; pozy przegubów pozostają w `handPoses.json`.

## Kontrola w 30 sekund

Otwórz arenę z gunner, włącz `god`. LPM strzela. R, odczekanie 0,24 s i kliknięcie
LPM daje cięcie bez strzału. PPM podczas strzelania celuje (przybliżenie), bez ostrza;
środkowy przycisk ma od razu rzucać ostrzem. Podczas lotu wciśnij 2, a następnie
LPM — wybrana broń strzela. Po resecie wraca karabin w ręku.

Wciśnij R i od razu kliknij LPM. Cięcie powinno ruszyć jeszcze przed końcem
zapłonu. Porównaj z przytrzymaniem LPM sprzed zmiany i sprawdź blok.
W `?scene=weapons-test&debug=1&equipT=0.63` wpisz `weapon kineticScatter`,
`weapon pulseBow` albo `weapon parallax`. W `?scene=melee-test&debug=1&blade=voltBlade&equipT=0.6`
porównaj zapłon z `blade infernoBlade`. Parametr `equipT` (0–1) zatrzymuje
dobycie bez odgłosu mechanizmu. Usuń go, by zobaczyć pełny ruch.
Sprawdź też palce na chwycie i spuście, lewą dłoń na łożu karabinu oraz F/E:
czy dłoń szybko wychodzi i spokojnie wraca bez przeskoku. R ma chować cały
zestaw poza ekran. Przy rzucie ostrza dłoń pozostaje otwarta; `blade twinBlades`
pokazuje dwa chwyty bez wolnej lewej dłoni, `blade staffBlade` ukrywa dłoń
podczas ciężkiego obrotu. Ruch myszy i chodzenie powinny dawać lekkie opóźnienie
i kołysanie bez utrudniania celowania. Szybkie sceny kontrolne:
`?scene=melee-test&debug=1` i `?scene=weapons-test&debug=1`.

## Gadżety (slot 4)

Gadżety (`stunner`, `empPistol`) trzymane są jak pistolet (chwyt oburącz), kalibracja z `tools/blender/weapons_v2_calibration.json`. Klawisz 4 wyciąga gadżet jak broń palną (`weapon_switched` ze `slot` = indeks gadżetu w `loadout.weapons`); HUD oznacza go klasą `hud__gadget--active`.
