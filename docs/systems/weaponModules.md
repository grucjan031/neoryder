# Warsztat modułów broni

Moduły wspierają build-crafting: gracz odblokowuje je trwale w warsztacie kryjówki,
a potem montuje w wybranych broniach w sekcji Ekwipunek. Odblokowanie nie jest
zużywalnym przedmiotem: jeden moduł może działać równocześnie w kilku broniach.

## Dane i montaż

Definicje: `src/data/modules/*.json`, schemat zod i rejestr:
`src/progression/moduleSchema.ts`. Pola: `id`, polskie `name` i `description`,
`tags: string[]`, wymagane `slot` i `visual`, opcjonalne `weaponKinds: string[]`,
`weaponCategories: string[]`, `weaponIds: string[]` oraz `patches`.
`weaponKinds` odnosi się do `fireMode` broni, `weaponCategories` do jej kategorii
(`weaponCategories.json`), `weaponIds` do konkretnych broni; pola łączą się koniunkcją
(`moduleFitsWeapon`), a brak pola dopuszcza wszystko. `visual.magnification` (opcjonalne,
tylko luneta) wyznacza proporcje obiektywu i długość tuby.
Łatka modułu zawiera wyłącznie `op`, `path`, `value`; cel wynika z montażu.

`progression.json.moduleSlotsPerWeapon` ustala limit (3). W
`LoadoutChoice.modules` kluczem jest id broni, a wartością uporządkowane id modułów.
Puste sloty nie mają wpisu; po usunięciu modułu pozostałe zachowują kolejność.
`MetaManager.setLoadout` sprawdza odblokowania, obecność broni w ekwipunku,
limit, brak duplikatów i konfliktów slotów w broni oraz zgodność trybu. Walidacja poprzedza zmianę stanu.
Zmiana w panelu wywołuje `setLoadout`, potem zapis meta. Usunięcie broni czyści
jej przypisania modułów.

## Moduły startowe

| Id               | Nazwa         | Działanie                                                        | Odblokowanie                                   | Tryby broni                     |
| ---------------- | ------------- | ---------------------------------------------------------------- | ---------------------------------------------- | ------------------------------- |
| `ricochet`       | Rykoszet      | Jedno odbicie od geometrii świata                                | 160 NOX, poziom 3                              | projectile, spread, pierce, lob |
| `pierce`         | Przebicie     | `pierceCount +1`: jeden dodatkowy cel, zachowany `pierceFalloff` | 180 NOX, poziom 4                              | projectile, spread, pierce      |
| `incendiary`     | Podpalenie    | Dopisuje `burning` na 3 s do statusów trafienia                  | 200 NOX, poziom 4                              | wszystkie                       |
| `superconductor` | Nadprzewodnik | Prędkość pocisku +20%, ciepło na strzał −15%                     | 240 NOX, poziom 5, osiągnięcie `reka-strzelca` | projectile, spread, pierce, lob |

Nadprzewodnik używa wariantu awaryjnego ustalonego w briefie. Istniejący
`DamageSystem` nie ma warunku obrażeń zależnego od statusu celu. Efekty
`damage_dealt` w `SynergySystem` potrafią dać czasowy modyfikator statystyk
albo trafić inny pobliski cel, ale nie dają +30% obrażeń temu samemu celowi.

## Rozwiązanie ekwipunku i zapis

`modulePatches(loadout)` przypisuje łatkom `target: weapon:<id>`, zachowując
kolejność broni i slotów. `RoomScene` podaje do `resolveLoadout` najpierw
łatki modułów, następnie `options.patches`.
Każda łatka zmienia kopię definicji i przechodzi ponowną walidację schematem broni.
`append` dopisuje tablicę do istniejącej tablicy; brakujące pole opcjonalne
traktuje jako `[]`. Istniejące statusy broni, np. przeciążenie EMP, zostają.

`loadoutChoiceSchema` domyślnie uzupełnia `modules: {}`, więc wcześniejsze
zapisy meta v3 nie wymagają migracji. Pełny `Loadout.modules` jest opcjonalny,
dlatego presety zachowują dotychczasowe działanie. `MetaManager.loadout()`
kopiuje przypisania; `RunManager.newRun` zamraża je wraz z resztą ekwipunku.
Zmiana warsztatu w trakcie runu nie zmienia już rozpoczętego zestawu.

## Rykoszet

Pole `ricochets` broni trafia do `ProjectileSpec.ricochets` i licznika w puli.
Trafienie w świat przy dodatnim liczniku odbija kierunek lustrzanie:
`d' = d − 2(d·n)n`. Tak samo odbijana jest prędkość pocisku balistycznego.
Licznik spada o jeden, a pocisk przebywa pozostały dystans bieżącego kroku.
Odbicie nie odnawia czasu życia, nie zmienia właściciela ani obrażeń.
Małe odsunięcie od powierzchni zapobiega ponownemu trafieniu wskutek precyzji Rapier.
Po wyczerpaniu odbić następna ściana kończy lot (EMP wybucha).
Wrogowie zużywają trafienia przebicia, nigdy licznik rykoszetów.
Rykoszet nie czyści listy trafionych celów: cel trafiony przed odbiciem nie dostanie
drugiego trafienia tego samego pocisku. Pocisk `lob` z rykoszetem odbija się od świata
przed wybuchem, a wybuch następuje dopiero po wyczerpaniu odbić (lub z końcem życia).
Pole `ricochets` istnieje tylko w trybach pociskowych (nie w `beam`).

## Kontrola i testy

W 30 sekund: `?scene=hub&debug=1`, `meta unlock all`, otwórz Warsztat,
wybierz pistolet i zamontuj Podpalenie oraz Rykoszet. Uruchom run z ekwipunkiem
meta; `query('resolvedLoadout')` pokazuje statusy i `ricochets: 1`.
Strzel do wroga i pod kątem w ścianę. Oceń czytelność odbicia, podpalania
i trzech slotów w ciemnym panelu warsztatu.

## Sloty i optyka (S4c, runda A)

Kolejność łatek jest stała: Wylot (`muzzle`), Ogniwo (`cell`), Optyka (`optic`),
niezależnie od kolejności tablicy. Po jednym module na slot. Przy wczytywaniu meta
starszy konflikt (np. Przebicie + Rykoszet) zachowuje pierwszy wpis slotu.
`SAVE_VERSION` nadal 6; nie zmienia się struktura zapisu.

| Slot   | Moduł         | Kształt / akcent |
| ------ | ------------- | ---------------- |
| Wylot  | Przebicie     | rail / white     |
| Wylot  | Rykoszet      | brake / amber    |
| Ogniwo | Podpalenie    | canister / amber |
| Ogniwo | Nadprzewodnik | coil / green     |
| Optyka | Kolimator     | reddot / green   |
| Optyka | Luneta        | scope / white    |

Optyka (B-Z6, zestaw 1×, 1×, 2,5×, 4×, 8×; szczegóły w sekcji „Optyka z realnym powiększeniem”):
Kolimator 1× (wejście ×0,6, rozrzut ×0,6), Holo 1× (×0,75 / ×0,45), Pryzmat 2,5× (×1,15 / ×0,35),
Luneta 4× (×1,4 / ×0,25), Luneta snajperska 8× (×1,8 / ×0,15). Bez optyki mnożniki wynoszą 1.
Wzory (patrz też [weapons.md](weapons.md), [hands.md](hands.md)): czas wejścia
`tuning.player.aim.inS × aimInScale`; FOV: z `aimMagnification` realne powiększenie
(`2·atan(tan(FOVbazowy/2) / powiększenie)`), bez niego bazowy × `aimFovScale` albo domyślne
0,72 (`adsFovScale` w `fpsCamera.ts`); rozrzut
`1 + (aim.spread × aimSpreadScale − 1) × aim`; czułość
`1 + (aim.sensitivity × aimSensitivityScale − 1) × aim`, gdzie `aimSensitivityScale` broni
albo `powiększenie^−0,8` (`adsSensitivityScale`, `tuning.player.aim.magnificationSensitivityExp`).
`aimInScale` jest podawane do `HeldItem` tylko w `RoomScene`; czułość i FOV z powiększeniem
obsługują `RoomScene` i Arena.
`beam` ignoruje `aimSpreadScale`. Wyjście z celowania i ruch pozostają bez zmian. Panel pokazuje tylko odblokowane,
zgodne moduły danego slotu, nazwę slotu, „— brak —” i opis efektu pod wyborem.

Fabryka `weaponModuleVisuals.ts` tworzy proceduralne bryły z własnymi materiałami
FPP. Parametry dopasowania są w `tuning.weaponModuleVisuals`.

### Dopasowanie do modelu broni

- Gniazda z GLB (modele weapons_v2): `socket_optic` (szyna), `socket_under` (podwieszenie
  pod łożem), `muzzle` (wylot); `socket_side` jest zarezerwowane dla dodatku bocznego (brak
  takiego modułu). Podstawa dodatku siada na gnieździe (środek stóp w X/Z ≤ 2 mm, wysokość
  szyny ≤ 2 mm), wylot jest współosiowy z `muzzle`. Modele bez gniazd (ostrza, stare GLB:
  rozpraszacz, EMP, snajperka, kusza…) używają dawnej heurystyki ułamka długości ramy
  `fromFront`. Gdy linia celowania nie mija modelu, optykę unosi przejściówka (blok od
  szyny do stopki, `visual.userData.seat.riser`), nie szczelina. U broni krótkiej `muzzle`
  leży przed zamkiem (nos lufy w okładzinie): przekrój wylotu mierzymy na nosie, nie na
  czole zamka. Bryła wyjścia z lunety (pierścienie, obiektyw) nie wchodzi w korpus.
- Optyka opiera się na powierzchni siatki GLB w miejscu każdej stopy.
  Podkładki łączą stopę z korpusem także na nierównej powierzchni. W pełnym
  ADS `visual.sight.target` i `rearZ` ustawiają znak i okular na osi kamery.
  `eyeReliefM` określa odległość oka od okularu, a `opticMinEyeZ` ogranicza
  zbliżenie korpusu do kamery przy dalekim mocowaniu optyki. Holo ma znak
  bursztynowy, kolimator zielony. Luneta ma otwarty okular i cienki pierścień
  celowniczy (bursztyn, nie czerwień ani magenta), a przybliżenie bierze z `aimMagnification`.
- W karabinie i rozpraszaczu chwyt przedni oraz laser wiszą centralnie pod osią
  wylotu (`socket.x`), przed dłonią podporową i bez jej przenikania; między
  dwoma lufami rozpraszacza stopa opiera się na parze symetrycznych podpór, a
  szerokość modułu mieści się w obrysie broni (`barrelSpanWidth`, tolerancja
  środka w X: `centerToleranceM` w `tuning.weaponModuleVisuals.grip`), dzięki
  czemu wiązka lasera biegnie w osi muszki. W blasterze i pistolecie stopa
  modułu jest przytwierdzona od spodu w osi lufy.
- Końcówkę centruje gniazdo `muzzle`, a jej
  przekrój i długość wynikają z wymiarów czoła lufy; tylna krawędź opiera się o
  faktyczne czoło lufy — przedni pierścień/opaskę `trim` obejmującą oś wylotu w
  zasięgu szyjki (`maxSleeveDepth`) albo `frame.min.z`, gdy brak takiego
  pierścienia (tolerancja `rearToleranceM`), dzięki czemu moduł nasuwa się na
  zwężaną szyjkę bez przerwy powietrznej. Minimalna długość wynosi 14% długości
  modelu. Barwny akcent widać od strony strzelca. Górna krawędź końcówki mieści
  się pod linią celowania. Otwarta obejma rozszerza się od czoła do obudowy i
  zachowuje oba kanały rozpraszacza. Błysk i poświata przesuwają się na koniec
  dodatku, a demontaż przywraca ich pozycje.
- Ogniwo bębnowe korzysta ze stopy pod korpusem. Położenie pozostałych ogniw wzdłuż korpusu bazuje na `heat_cell`. Dwie podpory łączą
  ogniwo z lokalną powierzchnią lewego boku, z uwzględnieniem wystających części.

`modulesOf` dostarcza zamrożone moduły runu w `RoomScene` (także misja liniowa).
Zmiana broni i dispose zdejmują dodatki.

Kontrola wizualna dla Claude: uruchom `npm run dev`, następnie
`node tools/screens/moduleVisuals.mjs http://localhost:5173 artifacts/module-visuals`.
Skrypt wymaga deweloperskiego serwera Vite i Chromium Playwright. Tworzy po trzy PNG
na każdą parę modelu i kształtu (biodro, ADS, widok boczny) oraz manifest. Używa prawdziwego
`FppViewModel` na neutralnym tle; kombinacje niedostępne w grze są oznaczone jako
kontrola geometrii. To kontrola brył i póz, bez symulowania FOV optyki ani bloomu
rozgrywki. Kadr boczny obejmuje bryłę broni z dodatkiem na około 60% szerokości.
Kamerę ustala rzut wierzchołków widocznych części. Wiązka lasera, błyski
i poświaty są pomijane w tym ujęciu. Podgląd kryjówki 3D opisuje następna sekcja.

Vitest: `weaponModuleVisuals.test.ts` (styk mocowania, drożność lufy i widok przez
optykę dla zgodnych par), `modules.test.ts` (dane, schematy, kopie, zgodność, przebicie i transport
parametrów), `patches.test.ts` (`append` i błędne dane),
`meta.test.ts` (walidacja i stare meta), `runMeta.test.ts` (zamrożenie modułów),
`fireModes.test.ts` (Rapier: jedno odbicie, pozostały dystans, druga ściana,
wróg, czas życia i ponowne użycie puli), `roomPatches.test.ts`
(pistolet rzeczywiście nakłada `burning`), `workshopPanel.test.ts`
(montaż, zapis, usuwanie i filtrowanie).

## Podgląd 3D w warsztacie (runda B)

Sekcja Ekwipunek warsztatu ma podgląd wybranej broni z założonymi modułami
(`src/render/weaponPreview.ts`, klasa `WeaponPreview`). Model ładuje wspólna funkcja
`loadWeaponScene` (`weaponModelLoader.ts`, ta sama co FPP: styl gry i `applyFppSurfaces`),
moduły dodaje `attachModuleVisuals` na KLONIE modelu, więc cache FPP się nie zmienia.
Własny `WebGLRenderer` (przezroczyste tło, `preserveDrawingBuffer`) rysuje klatki tylko,
gdy canvas jest widoczny (`IntersectionObserver`, także `start()/stop()`) i coś się zmienia:
przeciąganie (pointer events, mysz i dotyk; obrót Y i nachylenie ±25°), autoobrót 15°/s
(od razu po otwarciu i 3 s po puszczeniu), nowa broń lub rozmiar. Przy
`prefers-reduced-motion: reduce` nie ma autoobrotu (osobnego ustawienia w `Settings` brak).
Bez WebGL2 (jsdom, stare przeglądarki) podgląd się nie tworzy, a panel pokazuje notkę.
Kontener ma `data-testid="weapon-preview"`, `data-weapon` i `data-modules` (id po przecinku,
po `sanitizeModules`). Wybór broni: przyciski `data-action="preview"` nad podglądem
(widoczne od dwóch broni w ekwipunku); stan pomocniczy w `previewTarget` (`workshopState.ts`).
Testy: `weaponPreview.test.ts`, `workshopPreview.test.ts`, `workshopPanel.test.ts`
(fallback), e2e `workshopPreview.spec.ts` (kryjówka `?scene=hub&debug=1&fx=lite`).

## Sklep warsztatu: bronie i dodatki

Warsztat (`workshopPanel.ts`, `workshopState.ts`) ma zakładki „Bronie” i „Dodatki”. Wiersz
wybiera przedmiot, karta pokazuje cenę, opis, zgodność i porównanie statystyk przed/po
(obrażenia, szybkostrzelność, DPS, rozrzut, odrzut, ciepło) liczone z `moddedWeapon()`
(`src/progression/moddedWeapon.ts`, definicja po łatkach modułów). Akcje: Kup / Załóż / Zdejmij;
niedostępne pozycje pokazują powód (poziom, NOX, naszywka, brak zgodnej broni,
limit slotów, pełny ekwipunek). Kupno idzie przez `MetaManager.buyUnlock`; bronie mają wpisy
`weapon:<id>` w `unlocks.json` (bez zmiany zapisu, stare odblokowania zostają). Broń trafia do
slotu 2 (główna) albo 3 (podręczna, z perkiem także druga główna) i wypiera jego
zawartość razem z jej dodatkami ([weapons.md](weapons.md#sloty-123-i-kategorie-broni)).

Nowy slot `grip` (podwieszenie pod lufą) obok `muzzle`, `cell`, `optic`; limit
`moduleSlotsPerWeapon` bez zmian. Nowe pola broni (łatane przez moduły): `recoilScale`
(odrzut FPP), `hipSpreadScale` (rozrzut bez celowania), `heatCapacityScale`.

| Dodatek                | Slot   | Efekt                                               | Cena            |
| ---------------------- | ------ | --------------------------------------------------- | --------------- |
| Chwyt przedni          | grip   | odrzut ×0,7, szybkostrzelność ×1,08                 | 150 NOX, poz. 2 |
| Celownik laserowy      | grip   | rozrzut bez celowania ×0,4, zielona kropka          | 170 NOX, poz. 3 |
| Kompensator            | muzzle | odrzut ×0,5, rozrzut ×0,8                           | 170 NOX, poz. 3 |
| Celownik holograficzny | optic  | 1×, czas wejścia ×0,75, rozrzut w celowaniu ×0,45   | 190 NOX, poz. 4 |
| Rozszerzone ogniwo     | cell   | pojemność cieplna ×1,3                              | 200 NOX, poz. 4 |
| Ogniwo impulsowe       | cell   | obrażenia ×1,4, szybkostrzelność ×0,7, ciepło ×1,25 | 280 NOX, poz. 5 |

Wygląd: nowe kształty w `weaponModuleVisuals.ts` (ramka holo ze znakiem w bursztynie,
laser z kropką, kompensator, chwyt, ogniwa). Testy: `workshopShop.test.ts`, e2e
`workshopShop.spec.ts`.

### Dodatki specjalistyczne

| Moduł                                  | Efekt                                                                                                                                | Tryby broni                     | Zakup                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- | ------------------------------------- |
| Tłumik (`suppressor`)                  | Odrzut −20%, rozrzut −15%, ciepło na strzał −10%, prędkość pocisku −10%.                                                             | projectile, spread, pierce      | poz. 2, 150 NOX                       |
| Dławik (`choke`)                       | Rozrzut ×0,55, czas lotu pocisków ×1,4.                                                                                              | spread                          | poz. 2, 140 NOX                       |
| Radiator (`radiator`)                  | Ciepło na strzał −20%, obrażenia bezpośrednie −8%.                                                                                   | projectile, spread, pierce, lob | poz. 3, 170 NOX                       |
| Chwyt stabilizujący (`stabilizer`)     | Odrzut −45%, rozrzut −10%, szybkostrzelność −5%.                                                                                     | projectile, spread, pierce      | poz. 3, 180 NOX                       |
| Ogniwo bębnowe (`drumCell`)            | Pojemność cieplna ×1,6, szybkostrzelność −8%.                                                                                        | projectile, spread, pierce, lob | poz. 4, 210 NOX                       |
| Celownik pryzmatyczny (`prism`)        | Powiększenie 2,5×, czas wejścia w celowanie ×1,15, rozrzut podczas celowania ×0,35.                                                  | projectile, pierce, beam        | poz. 4, 200 NOX                       |
| Ogniwo przeciążeniowe (`overloadCell`) | Przeciążenie na 4 s, do 3 ładunków: cel otrzymuje +25% obrażeń za ładunek, przy 3 — ogłuszenie i wyładowanie. Ciepło na strzał +15%. | projectile, spread, pierce      | poz. 4, 180 NOX, naszywka `rezonator` |
| Ogniwo paraliżujące (`stunCell`)       | Ogłuszenie na 0,4 s, szybkostrzelność −15%.                                                                                          | pierce, lob                     | poz. 5, 200 NOX, naszywka `egzekutor` |

Na EMP ogłuszenie trafia do listy statusów wybuchu obok bazowego przeciążenia. Radiator skaluje obrażenia kontaktowe pocisku EMP. Wiązka ciągła korzysta z pola widzenia i czasu wejścia pryzmatu, a jej tryb strzału pomija rozrzut.

Testy `newModules.test.ts` sprawdzają zakup, zgodność, bryły, transport statusów oraz połączenie ogniwa bębnowego z tłumikiem na karabinie.

## Optyka z realnym powiększeniem i dopasowanie dodatków (B-Z6)

Nowe pole broni `aimMagnification` (≥ 1, łatane przez moduły optyki). FOV w pełnym ADS =
`2·atan(tan(FOVbazowy/2) / aimMagnification)`; bez pola działa jak dotąd (`aimFovScale`
albo `tuning.player.aim.fovScale`). Jedna funkcja `adsFovScale` (`src/player/fpsCamera.ts`)
obsługuje `arena.ts`, `roomScene.ts` i `weaponsTest.ts`. Czułość myszy w ADS skaluje się
o `powiększenie^−0,8` (`tuning.player.aim.magnificationSensitivityExp`), jeśli moduł lub broń nie
ustawia własnej `aimSensitivityScale`. Luneta od 4× (`tuning.player.aim.scopeVignette`)
przyciemnia obraz wokół okularu (`src/render/scopeVignette.ts`, nakładka DOM pod HUD-em).

| Moduł (`id`)                 | Powiększenie | Wejście w ADS | Rozrzut w ADS | Tryby / kategorie                     | Odblokowanie    |
| ---------------------------- | ------------ | ------------- | ------------- | ------------------------------------- | --------------- |
| Kolimator (`collimator`)     | 1×           | ×0,6          | ×0,6          | wszystkie poza pierce                 | 140 NOX, poz. 2 |
| Holo (`holo`)                | 1×           | ×0,75         | ×0,45         | projectile, spread                    | 190 NOX, poz. 4 |
| Pryzmat (`prism`)            | 2,5×         | ×1,15         | ×0,35         | projectile, pierce, beam              | 200 NOX, poz. 4 |
| Luneta 4× (`scope`)          | 4×           | ×1,4          | ×0,25         | projectile, beam                      | 220 NOX, poz. 5 |
| Luneta snajperska (`scope8`) | 8×           | ×1,8          | ×0,15         | tylko `weaponIds`: SVD-30 i snajperka | 240 NOX, poz. 6 |

Każda optyka mnoży własne `aimInScale` i `aimSpreadScale` broni przez wartości z tabeli.
Brak skali w danych oznacza 1. Przykładowo kolimator zachowuje różnicę w czasie
celowania AR-19 i M260 (odpowiednio 0,48 i 0,96 bazowego czasu). Na M417N
mnożnik rozrzutu maleje z 0,08 do 0,048. Na poligonie `ads optic` i `mod`
przeliczają razem definicję dla symulacji i podglądu, z limitem trzech dodatków.

Kolimator ma zaokrągloną ramkę z zielonym punktem. Holo ma ścięte narożniki,
niski emiter i cztery bursztynowe łuki wokół punktu. Pryzmat ma owalny tunel.
Szyba i otwór obudowy korzystają z jednego profilu, a skala znaku jest jednakowa
w obu osiach. Wysokość montażu uwzględnia wolne pole wokół znaku.

Luneta ma tubę z obiektywem rosnącym z powiększeniem (`visual.magnification`), pierścienie
montażowe na szynie i siatkę (pierścień z kreskami) w bursztynie. Statystyka „Przybliżenie w celowaniu”
w warsztacie pokazuje realne powiększenie (`adsMagnification`): 1×, 2,5×, 4×, 8×; broń z własnym
`aimFovScale` (snajperka) pokazuje stosunek tangensów (≈ 2,7×).

Zgodność wylotów i chwytów (moduł × kategoria broni; „—” = wykluczony `weaponKinds` lub
`weaponCategories`): karabin = rifle, SMG = smg, strzelba = shotgun, snajperka = sniper,
energia = energy (arc, beam), granatnik = launcher, pistolet = pistol, rewolwer = revolver.

| Moduł                   | karabin | SMG | strzelba | snajperka | energia | granatnik | pistolet   | rewolwer   |
| ----------------------- | ------- | --- | -------- | --------- | ------- | --------- | ---------- | ---------- |
| tłumik                  | tak     | tak | tak      | tak       | —       | —         | tak        | tak        |
| kompensator             | tak     | tak | tak      | tak       | —       | — (kat.)  | tak        | tak        |
| dławik                  | —       | —   | tak      | —         | —       | —         | —          | —          |
| przebicie (rail)        | tak     | tak | tak      | tak       | —       | —         | tak        | tak        |
| rykoszet (brake)        | tak     | tak | tak      | tak       | —       | tak       | tak        | tak        |
| chwyt przedni           | tak     | tak | tak      | —         | —       | —         | — (absurd) | — (absurd) |
| stabilizator (`angled`) | tak     | tak | tak      | tak       | —       | —         | — (absurd) | — (absurd) |
| laser                   | tak     | tak | tak      | —         | —       | —         | tak        | tak        |

## Łuk impulsowy

Łuk przyjmuje wyłącznie moduły wskazujące `pulseBow` w `weaponIds`. W warsztacie dostępne są
dwa gniazda, po jednej opcji z każdej pary. Wszystkie cztery moduły wymagają poziomu 5.

| Moduł | Gniazdo | NOX | Efekt |
| --- | --- | ---: | --- |
| Serwa refleksowe `bowReflex` | chwyt | 165 | Naciąg 0,56 s, obrażenia bezpośrednie −10%. |
| Kotwica fazowa `bowAnchor` | chwyt | 190 | Okno 0,13 s, premia +35% zamiast +20%. |
| Fala wtórna `bowNova` | ogniwo | 205 | Promień +35%, obrażenia wybuchu +25%, bezpośrednie −25%. |
| Rdzeń jonowy `bowIon` | ogniwo | 225 | Przy pełnym naciągu wybuch nakłada przeciążenie na 3 s. Promień −15%. |

Serwa i fala sprawdzają się na grupach. Kotwica i rdzeń nagradzają rytmiczne trafienia w silny cel.
Trzy ładunki przeciążenia powodują ogłuszenie i wyładowanie zgodnie z definicją statusu `overload`.

## Dodatki gadżetów (B-Z4)

Moduły z `weaponKinds: ["stun"]` (Paralizator) i `["emp"]` (ER-7) pasują tylko do gadżetów; moduły bez `weaponKinds` nie pasują do kategorii `gadget` (`moduleFitsWeapon`). Łatki używają pól `chargeCooldownS`, `damage`, `stun.durationS`, `rangeM`, `chain.*`, `radiusM`, `coneDeg`, `jam.*` (`set`/`add`/`append`). Sloty: kondensator i Przeciążenie cewki dzielą `cell`, Wzmacniacz pola i Szybkie ładowanie dzielą `cell`. Ceny 140–240 NOX w `unlocks.json`; broń: `stunner` 220 NOX (poziom 3), `empPistol` 260 NOX (poziom 4).

Krosno ma dolne gniazdo chwytu stabilizującego. Stabilizator wpływa na odrzut, rozrzut i odstęp między igłami. Długość, czas działania oraz limit nici pozostają bez zmian. Wyrzutnie z trybem `lob` nadal nie przyjmują stabilizatora.
