# Kryjówka (hub) — F4-07

## Pierwsze minuty — S10-01

`hubGuideTarget(meta, freePoints)` w `src/world/hubGuide.ts` jest czystą logiką:
brak zakończonych runów kieruje do `missions` (także przy wolnych punktach),
po runie wolne punkty kierują do `talents`, inaczej cel jest pusty.
Scena odczytuje `MetaManager.state` i `freePoints` w każdym `render()` oraz
pozycję celu z `layout.stations`. Widok `HubGuide` obraca strzałkę względem yaw,
pokazuje odległość w płaszczyźnie X/Z i tytuł stacji z `meta.pl.json`.
Chowa się poniżej `tuning.hub.guideHideRadiusM` (4 m), przy otwartej stacji,
mapie, rozmowie NPC, podczas siedzenia i bez celu. Powraca po ustaniu blokady;
`dispose()` usuwa DOM. Parametr trafia automatycznie do lil-gui.

Kontrola w `?scene=hub`: świeży zapis wskazuje Tablicę misji; po zakończonym
runie i z wolnymi punktami wskazuje Terminal talentów. Wydanie punktów usuwa
wskazówkę bez przeładowania. Testy: `hubGuide.test.ts`, `hub.spec.ts`.

## Rekwizyty

`hideout.json.props` definiuje `id`, `kind` (`jukebox`, `noodles`, `radio`, `bag`, `seat`, `klaser`, `bed`,
`look`, `billiard`, `boats`, `guitar`), `label` i `focus` o dodatnich wymiarach, takim jak dla stacji. Id są unikalne (`^[a-z0-9_]+$`).
E używa najbliższego trafienia promieniem z oka spośród stacji, NPC, rekwizytów i kota
w `interactRangeM`, pomijając cele zasłonięte wysoką geometrią (kolider bloku z górną krawędzią wyżej niż `losOccluderMinTopM` = 1,4 m nad podłogą;
lady, stoły i ławki nie zasłaniają, ściany i filary tak), i bierze wtedy kolejny niezasłonięty cel; podpowiedź pokazuje E i `label` z układu (nie z tekstów). Przytrzymanie nie powtarza
użycia (liczy się zbocze `power2`). Teksty i nazwy utworów są w walidowanym `src/data/hub/props.pl.json`
(`labels.{jukebox,noodles,radio,bag,seat,stand}`, `jukebox.{speaker,tracks[3]}`, `noodles.lines[≥2]`); do podpowiedzi
służy z nich tylko `labels.stand` („Wstań”), pozostałe etykiety bierze się z układu.

| id                    | kind     | label                  | focus: środek (x; y; z) → wymiary (x × y × z) |
| --------------------- | -------- | ---------------------- | --------------------------------------------- |
| `jukebox`             | jukebox  | Przełącz utwór         | −12,5; 0,9; −15,2 → 0,7 × 1,8 × 0,95          |
| `noodles`             | noodles  | Zjedz miskę            | −5,5; 1,15; −20,1 → 3,4 × 0,4 × 0,85          |
| `radio`               | radio    | Włącz / wyłącz audycję | 10,4; 1; 15,85 → 0,6 × 0,45 × 0,85            |
| `bag`                 | bag      | Uderz w worek          | 25,6; 2,1; −12,08 → 0,6 × 1,8 × 0,6           |
| `billiard`            | billiard | Uderz białą            | −3,4; 0,85; −17,42 → 2,2 × 0,3 × 1,2          |
| `boats`               | boats    | Puść łódkę             | −18,3; 0,62; −6,75 → 0,9 × 0,5 × 0,6          |
| `guitar`              | guitar   | Zagraj akord           | −11,42; 1; −17,13 → 0,5 × 1,2 × 0,6           |
| `seat_platform_couch` | seat     | Usiądź                 | −11; 0,6; −10,35 → 0,9 × 0,9 × 1,2            |
| `seat_canteen_bench`  | seat     | Usiądź                 | −11,9; 0,6; −22,4 → 1,2 × 0,9 × 0,9           |
| `seat_bar_stool`      | seat     | Usiądź                 | −0,2; 0,3; −15,8 → 0,5 × 0,6 × 0,5            |
| `seat_bunk_edge`      | seat     | Usiądź                 | −26,4; 0,4; 11,8 → 1,6 × 0,8 × 0,8            |
| `bunk_free`           | bed      | Prześpij się           | 20,9; 6,25; −11,66 → 0,94 × 0,5 × 1,7         |
| `klaser_table`        | klaser   | Klaser legend          | −3,5; 0,9; −15,2 → 1,7 × 0,5 × 0,8            |

- Szafa grająca na peronie B przełącza utwory 0→1→2→0 (start: „Ostatni peron”,
  dalej „Deszcz na kredyt”, „Świt odwołany”). Trzy oryginalne frazy basu i padów
  mają inne tempa i akordy; źródło ambience `jukebox` otrzymuje `track` (0–2). Chatter (`conversation` = id
  rekwizytu) podaje nazwę utworu jako kwestię mówiącego „Szafa grająca”.
- Lada Heli: „Zjedz miskę” losuje kwestię z danych przez `Rng.fork('hub-props')` i podaje ją przez chatter jako `hela`
  (`conversation` = `noodles`). Przez `noodlesWarmthS` = 2 s ciepłe przyciemnienie krawędzi zanika liniowo nad canvasem
  (pełnoekranowa nakładka: radialny gradient od przezroczystości do 45% promienia, na krawędzi `rgb(84 44 12 / 48%)`;
  krycie = pozostały czas / 2 s). CSS wyłącza je przy `prefers-reduced-motion: reduce`, pozostawiając komunikat.
- Radio na biurku Leny wymusza `lena_radio_broadcast`; następne E wyłącza
  audycję (z odnowieniem tej rozmowy) także podczas przerwy między kwestiami i przed końcem cooldownu.
- Worek w hali (bez collidera, żeby nie zakleszczyć gracza): bryła `fabric` o wymiarach `focus.size`, obręcz `rubber`
  (`size + bagRimExtraM` = 0,02 m, wysokość `bagRimHeightM` = 0,1 m) przy dnie i lina `rubber` (walec o promieniu
  `bagRopeRadiusM` = 0,018 m, 8 ścian) do punktu zawieszenia na wysokości `bagCeilingM` = 5 m nad osią focusu.
  E albo zbocze `attack` (LPM) przy wycelowanym worku nadaje impuls `bagImpulseRadS` = 0,8 rad/s:
  `v.x −= sin(yaw)·0,8`, `v.z −= cos(yaw)·0,8` (yaw gracza). Wahadło X/Z integruje w `step()`:
  `v −= bagGravityRadS2·sin(kąt)·dt` (3,4), `v *= exp(−bagDamping·dt)` (0,75), kąt ograniczony do ±`bagMaxAngleRad`
  (0,5 rad), spoczynek przy |kąt| i |v| < `bagRestEpsilon` (0,001). Render interpoluje poprzedni i bieżący kąt:
  `pivot.rotation.z = −kąt.x`, `pivot.rotation.x = kąt.z`. Reguła `hub_prop_used` z `kind: 'bag'` wybiera miękki dźwięk
  `bagHit`; scena nie pokazuje przy worku żadnego napisu.
- Siedziska (`seat`) opisuje sekcja „Siadanie”.

Każde zaakceptowane użycie (poza `seat`) emituje `hub_prop_used { prop, kind }` (kind ∈ jukebox|noodles|radio|bag).
Cooldown per id: `tuning.hub.propCooldownS = 1`, dla miski `noodlesCooldownS = 20`; radio można wyłączyć mimo cooldownu.
Użycie jukeboxa, miski i radia kończy dymek NPC i anuluje jeszcze nieodegrane powitanie (zob. „Reakcje na powrót”).
Przy otwartej stacji użycie jest odrzucane. Parametry wahadła i wyglądu liny: `tuning.hub.bag*`.
`hub use <propId>` pomija dystans, zachowuje cooldown (dla siedziska przełącza siadanie); `query('hubProps')`
zwraca `{ id, kind, cooldownLeft, track?, angle?: { x, z } }[]`. `hub look <propId>`
ustawia spojrzenie do testu E.

Kamery do sprawdzenia w `?scene=hub&debug=1` (po teleportacji można użyć `hub look <propId>`):

| Rekwizyt      | Kamera                      |
| ------------- | --------------------------- |
| Szafa grająca | `hub tp -10.6 -15.2 90 -6`  |
| Miska         | `hub tp -5.5 -18.8 0 -16`   |
| Radio         | `hub tp 9.2 16.9 -50 -14`   |
| Worek         | `hub tp 25.6 -10.4 0 6`     |
| Bilard        | `hub tp -5.2 -17.3 -90 -24` |
| Łódki         | `hub tp -18.3 -8 180 -28`   |
| Gitara        | `hub tp -10.1 -17.4 80 -12` |

## Migotanie

Napisy, lampy i neony korzystają z jednego schematu; wzory konkretnych lamp są w generatorze (`tools/hub/kamienna/`).

Opcjonalne `lights[].flicker`, `signs[].flicker` oraz `stations[].sign.flicker`
przyjmują `{ pattern: 'buzz' | 'fail' | 'pulse', strength?: 0..1, periodS?: >0 }`
(dla `signs[]` dopuszczalna jest też sama liczba 0..1 — starszy format).
`CityDressing` aktualizuje światła i napisy teksturowe, `HubDecor.update(frameDt)`
aktualizuje niezależne materiały napisów stacji. Wszystko używa czasu renderu
i osobnych ziaren kosmetycznych. Wyłączenie „Błyski ekranu” zatrzymuje buzz/fail,
zostawia pulse. Domyślne liczby: `tuning.city.flicker*`.
Format, wzory i scena podglądu: [city.md](city.md#wzory-migotania).

Grywalna kryjówka komórki ruchu oporu „Iskra” w nieczynnej stacji metra: scena `?scene=hub`
(`src/scenes/hub.ts`, `HubScene`). Gracz chodzi kontrolerem FPP (ruch, skok, dash, ślizg) bez wrogów, fal i systemów
walki; ręce pokazują ostrze plazmowe w spoczynku (`FppViewModel` z nieruchomym `BladeView`). Podejście do stacji,
spojrzenie na nią i naciśnięcie E otwiera nakładkę UI. Decyzje: `docs/adr/0007-meta-progres-f4.md` pkt 10,
styl: `docs/adr/0006-neon-noir.md`.

## Układ i dane

- `src/data/hub/hideout.json` (`id` `hideout`, `name` „Kryjówka Iskry”, `theme` `hideout`, `playerSpawn` (−47,5; 0; 0) w Kuźni,
  `playerSpawnYawDeg` −90: pierwszy kadr biegnie przez śluzę trofeów do hali). **Nie edytuj go ręcznie**: generuje go deterministyczny
  skrypt `node tools/hub/kamienna/build.mjs` (z `--check` dodatkowo waliduje wynik schematem). Ten sam skrypt pisze
  `hideoutAmbience.json` i `ambience.json`. Pliki generatora: `_kit.mjs` (bryły, modele, barierki, rampy, światła), `_shell.mjs`
  (mury, otwory, kanał, antresola, kładka i stałe pomieszczeń), `_forge.mjs` (Kuźnia i śluza), `_hall.mjs` (perony, domy z kontenerów,
  targ, poligon, malowidła), `_rooms.mjs` (bar, serwerownia, pompy, ściana zaginionych), `_life.mjs` (stacje, NPC, rekwizyty, strefy
  planu, zwierzęta), `_looks.mjs` (wygląd NPC), `_grime.mjs` (zacieki, kałuże, graffiti, ślady), `_campaign.mjs` (ślady kampanii),
  `_store.mjs` (magazyn), `_dorm.mjs` (sypialnia), `_guards.mjs` (straż z karabinami i mieszkańcy sypialni), `_wing.mjs` (sale
  rozbudowy), `_ambience.mjs` (dźwięk i drobne zdarzenia).
  Po zmianie generatora: `node tools/hub/kamienna/build.mjs --check`, `node tools/levels/buildM15.mjs --level` (misja M15 toczy się
  w tej samej stacji), `npm run map:qa -- hideout`, testy `hub*` i `missionM15Level`.
  Po zmianie geometrii porównaj `npm run map:qa -- hideout hideout-expanded m15`
  i `node tools/maps/playerProbe.mjs hideout hideout-expanded m15`.
  Południowa rampa biegnie od x = 11 na galerii do x = 19,7 na peronie.
  Obie pary namiotów w Dolnej mają cztery przekroje zwężające się ku kalenicy
  i zostawiają przejście dla wózka. Wariant z drugą parą sprawdzisz przez
  `?scene=hub&debug=1&upgrades=all&strength=384`. Szczegóły w
  [audycie Kamiennej](../maps/audyt-2026-12-29.md#run23run27-i-kamienna).
  Walidacja: `src/world/hubSchema.ts` (`loadHubLayout`). Układ, zawartość pomieszczeń i kadry kontrolne: `docs/maps/hideout.md`.
  Format pokoju:
  `playerSpawn`, `blocks` (`material`, `model` `city_*`), pola oprawy z `dressingSchema` (`theme`, `signs`, `lights`,
  `decals`, `ambientFx`, `decor`) plus pola kryjówki:
  - `blocks[].interactive: true` — jasny obiekt interaktywny (materiał `interactive`, #d9dde3);
  - `stations: { id, position {x,z}, radius, focus {position {x,y,z}, size {x,y,z}}, label, sign? }[]` — `id` z `HUB_STATION_IDS`, środek strefy na podłodze;
    `focus` określa środek i dodatnie wymiary bryły obiektu (dla poligonu: wejścia tunelu);
    `sign` (pozycja, rozmiar `{w,h}`, `yaw`, `color?` hex — domyślnie `#ffae1a`, `flicker?`, `style?`, `icon?`, `hangM?`) to szyld z tekstu `label` (sekcja „Szyldy”);
  - `neonTexts?: { text, position {x,y,z}, size {w,h}, yaw, color, flicker? }[]` — niezależne napisy oprawy,
    rysowane tak samo jak `sign` stacji; `color` to wyłącznie `#ffae1a`, `#6dff4a`, `#8a5cff`,
    `#3d7bff` lub `#fff1d6`. Oznaczenia: NA ANTENIE, JADŁODAJNIA, KWATERY, RADIO ISKRA i TARG;
  - `blocks[].yaw` — obrót modelu `city_*` wokół środka (wielokrotność 90°; `size` jest już w osiach świata);
    `blocks[].material` ma poza materiałami pokoju także `wood`, `fabric`, `machine`, `paint`, `lacquer`, `plastic`,
    `rubber` i świecące paski `neon_amber|green|violet|blue|white` (bloom);
  - `panels: { kind: 'tiles' | 'screen' | 'poster' | 'glow', texture (^[a-z0-9_]+$), position, size, yaw, tileM?, tint?, roughness?, glow? }[]` — okładziny bez collidera:
    `tiles` to okładzina ściany (dowolna tekstura z `surfaces/`, powtarzana co `tileM` m, domyślnie 3), `screen` to świecący ekran
    (`screens/screen_*` jako nadruk `mat_screen_*` albo `screens/met_screen_*` jako świecący materiał `HubDecor`, bloom), `poster` to nieprzezroczysty plakat, baner albo mural
    (`posters/<texture>.webp`, ładowany przez `HubDecor`, bo `dressingSchema` nie ma tej kategorii); `glow` (0..1) przy plakacie to
    podświetlenie kasetonu. `glow` jako rodzaj to poświata bez źródła światła (kształt w `texture`: `radial` | `up` | `down` | `soft`,
    `tint` obowiązkowo z palety ADR 0006, jasność `glow`); pole `glow` przy innych rodzajach i kształt spoza listy to błąd walidacji.
  - `npcs: { id, position {x, z, y?}, rotationDeg, animation?, accent, scale?, route?, look?, seat?: { heightM, offset {x,y,z} } }[]` — postacie (sekcja „NPC”);
  - `blocks[].shape: 'barrel'` — otwarta beczka z blachy (walec z obręczami i ciemnym wnętrzem), z koliderem walca;
  - `fires: { position, size? }[]` — płomień w beczce (skrzyżowane płaszczyzny z gradientem, addytywnie, bloom, migotanie w `HubDecor.update`);
  - `props` (rekwizyty — sekcja „Rekwizyty”), `fauna` (sekcja „Zwierzęta”), `zones` (plan stacji — sekcja „Plan stacji”).
- Walidacja układu używa `validateLayout` z `roomSchema.ts` (ta sama co spawny pokoi): środki stref i stojących NPC muszą
  leżeć na podłodze na poziomie `playerSpawn.y`, poza blokami i być osiągalne od `playerSpawn` na siatce 1 m (komórka
  1 × 1 m musi mieścić się w jednym bloku podłogi, więc krawędzie podłóg i przejść leżą na całkowitych współrzędnych;
  cienkie nakładki, np. pasy ostrzegawcze, mają dolną krawędź ponad podłogą i nie są przeszkodą). Dodatkowo: jedna
  stacja każdego `id`, jeden NPC każdego `id`, strefy nie nachodzą na siebie (odległość środków ≥ suma promieni).
  Siedzący NPC (`animation` zaczyna się od `Sitting`) wymaga `seat` i siedziska pod miednicą, więc nie podlega walidacji bloków dla stojących postaci.
- Motyw `hideout` (`src/data/themes/hideout.json`): bez deszczu i panoramy, niebo `skyTop #05070d` / `skyHorizon #0a0d18`, chłodna mgła
  `#222c5a` (`fogStrength` 0,85, od 10 do 78 m, `heightFogDensity` 0,012), światło otoczenia `hemiSky #6f76a6` / `hemiGround #35344e`
  (`hemiIntensity` 3), słabe światło kluczowe `#7f8fc0` (0,35), mokra posadzka z odbiciami (`reflectionStrength` 1,3), cieńszy tusz tylko
  tutaj (blok `look`, opis w `render.md`), bloom 0,42 / promień 0,85, winieta 0,42. Światła układu mają `visibleFrom`: lampa świeci tylko
  wtedy, gdy kamera jest w jej pomieszczeniu albo tuż przed wejściem, więc sale nie zabierają sobie puli `tuning.city.maxLights`.

### Wygląd okładzin, napisów, płomieni i beczek (`HubDecor`, `HubScene.buildBlocks`)

Wszystko kosmetyczne, bez colliderów; płaszczyzny patrzą w +Z przy `yaw` = 0. Nieruchome okładziny, plakaty i ekrany są scalane po
materiale w komórkach 20 m (`HUB_BATCH_CELL_M`). Napisy i płomienie mają osobne siatki.

- `tiles`: materiał standardowy (`roughness` domyślnie 0,55, metalness 0), kolor `tint` (domyślnie `#8e9ab0`), tekstura `surfaces/<texture>`
  powtarzana co `tileM` m (domyślnie 3) przez skalowanie UV; panele o wspólnej teksturze, barwie i szorstkości dzielą materiał. W hali, korytarzu i skrzydłach dolne partie ścian pokrywa ciemny, matowy beton `concrete_raw_cast` (`tint` `#8490a3`, `tileM` 4 m, `roughness` 0,94), w kąciku łączności i radiu zostają płyty `tech_panel` (`#8a97b0`), a końce pasażu zamykają przegrody `container_corrugated_graphite` (`tileM` 5 m, `roughness` 0,8).
- `screen`: materiał nadruku `mat_<texture>` (świeci w bloomie), UV odwrócone w V, bez konturu.
- `poster`: `/assets/textures/posters/<texture>.webp` (obecne: `banner_iskra`, `mural_spark`, `poster_iskra_recruit`,
  `poster_koalicja_defaced`), roughness 0,85, kolor sRGB, anizotropia 4, `polygonOffset` (−1; −2) dla płaszczyzn przy ścianie; brak pliku
  daje jednolity kolor `#3a4458` i ostrzeżenie w konsoli. Z `glow` > 0 plakat świeci własną teksturą (`emissiveMap` = mapa,
  `emissiveIntensity` = `glow` × `tuning.hub.posterGlowStrength` 1) (malowidła i plakaty hali).
- `glow` (poświata): `MeshBasic` z gradientem 64 × 64 px generowanym w kodzie (biały, alfa = kształt^`glowFalloff` 1,3), barwa `tint` ×
  `glow` (domyślnie `glowDefault` 0,4) × `glowStrength` 1, mieszanie addytywne, `depthWrite` wyłączony, bez bloomu i konturu, tylko przód
  (z tyłu niewidoczna — np. poświata okien składu nie świeci do wnętrza wagonu). `radial` — plama (kinkiet, halo lampy), `up` / `down` —
  łuna wachlarzem od dolnej / górnej krawędzi (lampa galerii, świetlówka), `soft` — miękki prostokąt (okno). Poświaty o tym samym kształcie,
  barwie i jasności dzielą materiał i scalają się w komórkach `HUB_BATCH_CELL_M` (`batchTransparent`).
- Napisy (`sign` stacji i `neonTexts`): szyldy z geometrii, sekcja „Szyldy” niżej.
- Ogień (`fires[]`): tekstura 64 × 96 px — trzy języki płomienia na całą wysokość (gradient od podstawy `#fff1d6` → `#ffae1a` → przezroczysty
  czubek, warstwy dodawane) i gorący rdzeń u podstawy; `firePlanes` = 3 płaszczyzny obrócone co π/3, rozmiar `size` (domyślnie
  `fireDefaultSizeM` 0,6; w kryjówce 1,05 przy ognisku na P1 i 0,75 w barze) × `fireHeightRatio` 1,45 w pionie, skala
  `fireSizeScale` 0,7, jasność `fireBrightness` 0,85, krycie `fireOpacity` 0,9, addytywnie, `depthTest` włączony, `depthWrite` wyłączony.
  Podstawa płomienia leży na krawędzi beczki (kotwice `hideoutAmbience.json`); płomień jest węższy niż otwór beczki (< 0,8 m)
  i może wystawać ponad nią (< 1,3 m z migotaniem). Migotanie wysokości: `1 + 0,12·sin(φ) + 0,07·sin(2,7·φ + 1,3)`,
  `φ = czas·7 Hz + indeks·2,1 + płaszczyzna·1,7`; szerokość maleje, gdy płomień strzela w górę (`× (1 − fireSway 0,3 · (migotanie − 1))`)
  (`fireFlickerHz`, `fireFlicker*Amplitude`, `fireSway`, `fireSeedPhase`, `firePlanePhase`).
- Beczka (`blocks[].shape: 'barrel'`): collider walca (promień `size.x/2`, wysokość `size.y`); widok — otwarty walec `rust` (20 ścian),
  cztery obręcze `metal` (promień ×1,03, grubość 4% wysokości) na poziomach −0,44, −0,22, +0,22, +0,48 wysokości oraz ciemny dysk `rubber`
  (promień ×0,98, grubość 2%) na poziomie +0,36 wysokości jako wnętrze.
- Bloki bez modelu rysują się jako prostopadłościan (materiał `interactive` dla `interactive: true`, inaczej `material`, domyślnie `world`);
  blok z `model` `city_*` zastępuje bryłę modelem ustawionym na dolnej ścianie bloku i obróconym o `yaw`.

## Układ

Współrzędne: +X na wschód, +Z na południe, perony na y 0, dno kanału −1,6, antresola, galeria i kładka 5,5.
Droga od startu: Kuźnia → śluza trofeów → mostek → hala z kanałem; z peronów wejścia do baru, serwerowni z radiem, pomp i ściany
zaginionych; schody na antresolę (P1) i galerię południową (P2) łączy kładka nad torami, więc nie ma ślepych końców. Z kanału
wychodzi się dwoma zejściami do wody. Zakresy, zawartość i kadry: `docs/maps/hideout.md`, sekcja „Stan obecny”.

## Stacje i strefy

`selectHubTarget`, `selectHubFocus` i `HubStations` (`src/world/hubStations.ts`, bez DOM i Three.js, testowalne w Vitest):

- wybór (`selectHubTarget`: stacje, NPC i rekwizyty razem, w tej kolejności przy remisie; `selectHubFocus` zwraca tylko stację) wymaga przecięcia promienia z oka
  gracza w kierunku kamery (yaw + pitch; kierunek `(−sin yaw·cos pitch, sin pitch, −cos yaw·cos pitch)`) z AABB `focus` stacji, NPC lub rekwizytu, powiększonym z każdej strony o `tuning.hub.focusPaddingM` (0,2 m). Odległość od oka
  do trafienia musi być ≤ `tuning.hub.interactRangeM` (3,5 m). Wygrywa najbliższe trafienie,
  także z bliska i przy spojrzeniu w dół. Wysokość oka uwzględnia przysiad;
  `radius` nie ogranicza interakcji (służy walidacji rozłączności stref i średnicy plamy światła);
- przy celu NPC lub Węgielku `HubScene` sprawdza promień Rapierem do trafienia w AABB. Bryła otoczenia
  przed celem ukrywa podpowiedź i blokuje E. Plakat Iskry w hali wisi powyżej schodów na antresolę,
  a ekran na zachodniej ścianie jest odsunięty od drzwi;
- samo wejście w promień niczego nie otwiera. Dopiero zbocze naciśnięcia E (istniejąca akcja `power2`,
  nazwana w scenie `HUB_INTERACT_ACTION`) otwiera wybraną stację i emituje `hub_station_opened { station }`;
  `HubScene` nasłuchuje tego zdarzenia i pokazuje nakładkę przez `HubScreens.show`;
- `HubPrompt` (`src/ui/hubPrompt.ts`) pokazuje klawisz E w ramce i `label` stacji lub rekwizytu na środku dolnej części ekranu
  (dla NPC: „Porozmawiaj” z imieniem NPC jako małym podpisem nad etykietą, trzeci argument `update`; podczas siedzenia: „Wstań”).
  Wygląd: płytka HUD z bursztynowym klawiszem (`hubScreens.css`), podpis domyślnie „Interakcja”, dla NPC imię.
  Podpowiedź znika przy braku celu w celowniku lub otwartej nakładce/planie; podczas dymka NPC jest ukryta. Teksty: sekcja `hub` w
  `src/data/ui/meta.pl.json`; aktualizacja DOM podpowiedzi odbywa się podczas renderowania;
- przy otwartej stacji gracz stoi w miejscu (scena nie krokuje kontrolera ani fizyki), a kursor jest zwolniony
  (`HtmlHubScreens.show` robi `exitPointerLock`, jak ekrany runu);
- przy otwartej nakładce E nic nie robi. Po zamknięciu nowe naciśnięcie E może otworzyć tę samą stację
  bez wychodzenia ze strefy; nie ma histerezy ani automatycznego ponownego otwierania. Pierwszy snapshot wejścia
  po zamknięciu ignoruje interakcję, aby odrzucić zaległe E z czasu pauzy, gdy pętla nie wykonywała kroków;
- zamknięcie (`Zamknij`, Esc, `hub close`) wywołuje `ctx.resume`, więc gra wraca do przechwyconej myszy.
- Otwarta odprawa misji (`[data-mission-debrief][open]`) działa jak otwarta stacja: `main.ts` (`ownsInterface`) nie otwiera nad nią menu pauzy, a `HubScene` wstrzymuje ruch i powitanie po powrocie do zamknięcia odprawy (opcja `debriefOpen` w testach).

Stacje (`HUB_STATION_IDS`; wartości z `hideout.json`). `upgrades` otwiera panel ROZBUDOWA
(ulepszanie kryjówki), `equipment` panel „Ekwipunek” (`gearPanel.ts`, `docs/systems/gear.md`). Kontrakt w `docs/api.md`.

| id          | label     | strefa: środek (x; z), promień | focus: środek (x; y; z) → wymiary  | napis `sign`                  |
| ----------- | --------- | ------------------------------ | ---------------------------------- | ----------------------------- |
| `workshop`  | WARSZTAT  | −43,2; −4; r 1,1               | −43,2; 1,1; −6 → 3,6 × 2,2 × 1,8   | −43,2; 3,74; −6,96; `#ffae1a` |
| `equipment` | EKWIPUNEK | −37,4; −4,6; r 1,1             | −37,4; 1,1; −7,2 → 2,8 × 2,6 × 1,6 | −37,4; 3,7; −6,96; `#fff1d6`  |
| `upgrades`  | ROZBUDOWA | −43,2; 3,6; r 1,1              | −43,2; 1,1; 5,6 → 3 × 1,8 × 1,8    | −43,2; 3,74; 6,96; `#3d7bff`  |
| `talents`   | TALENTY   | −37,4; 1,8; r 1,1              | −37,4; 1,1; 5 → 3,4 × 3 × 3        | −40,5; 5; 6,96; `#8a5cff`     |
| `trophies`  | TROFEA    | −31; −3; r 1,1                 | −31; 1,1; −4,5 → 4,6 × 2,2 × 0,95  | −31; 3; −4,97; `#fff1d6`      |
| `missions`  | MISJE     | −23,8; −9; r 1,3               | −23,8; 1; −10,9 → 2,6 × 2 × 1,6    | −23,8; 4,8; −12,95; `#ffae1a` |
| `arena`     | POLIGON   | 25,7; −9,6; r 1,1              | 27,6; 0,8; −9,6 → 0,9 × 1,6 × 1,8  | 27,98; 3; −9,6; `#3d7bff`     |

### Szyldy

`HubSigns` (`src/render/signs/`) buduje wszystkie napisy kryjówki (`stations[].sign`, `neonTexts`, napisy skrzydła) z geometrii, bez płócien i tekstur
liter. Napis stacji pokazuje wyłącznie jej szyld.

- **Rodzaj** (`style`, `src/world/hubSignSchema.ts`): `channel` blacha z wypukłymi świecącymi literami i pasem ostrzegawczym (Warsztat, Sztab),
  `stencil` blacha malowana szablonem, z lampą na wysięgniku (Ekwipunek, Magazyn), `blueprint` skrzynka z rysunkiem technicznym (Rozbudowa),
  `lightbox` skrzynka świetlna metra z pasem linii i przystankami (Misje, Kamienna Dolna, wejścia), `tube` litery z rurki neonowej na przydymionej
  płycie, z szynami, elektrodami i kablem (Talenty, Rezonans, bar), `marquee` tablica z żarówkami (Trofea), `enamel` emaliowana tabliczka z lamówką
  (domyślny), `letters` same litery na szynach (Poligon, Kamienna), `paint` farba na ścianie, `led` tablica diodowa (bieżące komunikaty).
- **Piktogram** (`icon`): 29 znaków z kresek w `signGlyphs.ts`; ten sam znak ma znacznik z daleka.
- **Zawieszenie**: `hangM` to długość prętów pod galerią; bez niego szyld przylega do ściany (`position` leży 3 cm przed nią).
- **Litery**: kontury kroju gry (Chakra Petch 700, polskie znaki i strzałki) w `src/data/hub/signFont.json`, generowane przez
  `python tools/signs/font.py`. Rurki neonowe mają własne łamane; napis z brakującym znakiem rysuje się jako `enamel`.
- **Wygląd w danych**: tabela `tools/hub/kamienna/_signs.mjs` (napis → rodzaj, piktogram, rozmiar). Nowy napis bez wpisu przerywa generator.
- **Koszt**: szyldy w komórce 9 × 9 m scalają się w najwyżej trzy siatki (`solid` z atrybutem samoświecenia `lit`, `glow` z bloomem, `halo` addytywne);
  szyld z `flicker` ma własne. Siatki leżą prosto pod korzeniem `HubDecor`, więc chowa je `HubRoomView`. Jasność = zasilanie × `sourceFlicker`.

**Prowadzenie do stacji** (`HubStationMarkers`): miękka plama światła na podłodze strefy (jedna siatka instancji dla wszystkich stacji; barwa szyldu
z domieszką ciepłej bieli) i okrągły piktogram, który pojawia się od ok. 7 m za strefą i tylko wtedy, gdy szyldu nie widać z przodu
(`signHiddenFactor`). Rośnie z odległością od 0,5 do 1,15 m, zasłaniają go ściany, a niewidoczny nie jest rysowany. Stacja wskazana przez przewodnik
ma mocniejszą, wolno pulsującą plamę.

### Rozbudowa i skrzydło zachodnie

Stacja `upgrades` sprzedaje 6 placówek po 3 stopnie (18 zakupów; liczby w `src/data/hub/upgrades.json`, logika w `src/progression/hideout.ts`, ekonomia w `docs/systems/meta.md`). Pierwszy zakup otwiera zachodnią bramę Kuźni i skrzydło (x −70…−50,4, z −9…9); od tej chwili gracz zaczyna na jego końcu i przechodzi obok wszystkich sal.

| Placówka    | Sala (x; strona) | Co widać z kolejnymi stopniami                                    |
| ----------- | ---------------- | ----------------------------------------------------------------- |
| `hackers`   | −53,6; północ    | ludzie przy biurkach, ściana ekranów z włamaniem do Kurogane Arms |
| `radio`     | −53,6; południe  | studio, antena, słuchacze                                         |
| `miners`    | −60,2; północ    | szafy koparek, wieża chłodzenia, licznik bloków                   |
| `drones`    | −60,2; południe  | warsztat, regały maszyn, drony w locie                            |
| `intel`     | −66,8; północ    | tablica śledcza, informatorzy, zaczernione akta                   |
| `smugglers` | −66,8; południe  | kontener, towar, kurierzy                                         |

- **Geometria:** `tools/hub/kamienna/_wing.mjs` → `src/data/hub/expansion.json` (lista elementów z warunkiem `when`: placówka i zakres stopni, poziom lub liczba zakupów). `applyHubExpansion` nakłada je na układ przed utworzeniem `HubMap`, więc kolizje, trasy i NPC działają jak w reszcie kryjówki. Puste sale mają napis „DO ZAGOSPODAROWANIA”. `node tools/hub/kamienna/build.mjs --check` sprawdza 19 wariantów.
- **Po zakupie** zamknięcie panelu wczytuje scenę z `?built=<id>`: gracz staje przed nową salą, jej ekrany się uruchamiają (`tuning.hub.wingRevealS`; bez migotania, gdy wyłączone są błyski), a napis podaje salę, stopień i poziom kryjówki.
- **Po zakupie ktoś to komentuje:** po `builtRemarkDelayS` najbliższy mieszkaniec w promieniu `builtRemarkRadiusM` mówi kwestię `built` z `events.pl.json`; jeśli trwa rozmowa, czeka na ciszę do `builtRemarkPatienceS`.
- **Poziom zmienia też ludzi i broń:** 3 Stempel przy bramie skrzydła, 5 karabin maszynowy magazyniera, 6 patrol Huka w korytarzu, 7 karabin wyborowy Flary, 8 nowe karabiny posterunków, 9 Jaskółka na kładce. `levelLines` w `expansion.pl.json` dopisują mieszkańcowi kwestie z najwyższego osiągniętego poziomu, a ekran „STAN ZAPASÓW” w magazynie pokazuje coraz pełniejsze zapasy.
- **Wygląd poziomów:** 2 otwarcie skrzydła, 3 lampiony na ściankach, 4 girlandy, 5 banery Iskry w Kuźni, 6 rośliny, 7 banery nad bramą do miasta, 8 dywany w korytarzu, 9 kolorowe lampiony i fioletowe światło, 10 neon „TWIERDZA KAMIENNA”. Schemat odrzuca układ, w którym poziom albo stopień niczego nie zmienia.
- **Dźwięk:** pole `sounds` elementów (`hubAmbienceSources`): stukot klawiatur (`keys`, `tuning.audio.ambienceKeys`), radio, szum koparek, generator, holostół.
- **Ekrany i drony:** `HubExpansionView` — jeden canvas na rodzaj ekranu i jedna siatka na rodzaj i barwę, odświeżane `tuning.hub.wingScreenHz` razy na sekundę tylko w pobliżu gracza i gdy skrzydło jest rysowane. Tablica nad bramą pokazuje prawdziwą sumę dochodu i NOX/h. Każde pomieszczenie z ekranami ma własny widok, więc niewidoczna sala ich nie odświeża.
- **Światło sal:** główne światło sali ma `priority`, a wszystkie światła sal `frontOnly`: gdy gracz patrzy z korytarza na jedną stronę, pula 8 lamp nie trafia do sal za jego plecami (`tuning.city.lightBehindM`).
- **Raport dochodu:** `showHideoutReport` trzyma sumę i przycisk w przyklejonej stopce, więc przy 6 placówkach na 1280×720 nic nie wychodzi poza kadr.
- **Piszący:** NPC z `typing: true` dostaje `HubTypist` (ręce na klawiaturze przez `hubArms.ts`); w rozmowie odrywa dłonie. `look.face` pożycza głowę mieszkańca z `npc_residents.glb`.
- **Sprawdzenie w 30 s:** `?scene=hub&debug=1&upgrades=all` (bez zapisu; także `upgrades=hackers:2,radio:1`), konsola: `hub upgrade all|reset|<id> <0-3>` (zapisuje), `hub income <godziny poza grą> [godziny gry]`, zapytanie `hideout`.

### Magazyn, sypialnia i straż

Trzy rzeczy podstawowe: są od pierwszego wejścia, bez zakupów.

- **Magazyn** (x −28…−15, z −23…−14; drzwi w północnej ścianie peronu 1, obok tablicy misji; `_store.mjs`): zbrojownia za kratą, regały z numerami zatok 1–4, żywność, woda w beczkach, części, ściana słoików, waga i biurko magazyniera. Pilnuje go Rygiel z karabinem; nocą obchodzi zatoki. Ekran „STAN ZAPASÓW” (`kind: 'stock'`, `hubStock(level)`) pokazuje wodę, żywność, amunicję, części i liczbę dni, na które wystarczą: od 6 dni na poziomie 1 do 90 na poziomie 10. To opis stanu stacji, nie waluta.
- **Sypialnia** (x 6,4…22,4, z −23…−14; drzwi obok poligonu; `_dorm.mjs`): 8 piętrowych prycz z zasłonami, piecyk, fotel, kanapa, stół, umywalki, szafki, suszarnia i półka z książkami. Mieszkają tu Flanela, Pestka, Zmora, Kilof i Mgła; śpiący mają koc i chrapią (`snore`, źródło przy Kilofie, głośniej w nocy). Wolna prycza `dorm_free` działa jak `bunk_free` (drzemka do następnej pory), a na kanapie można usiąść (`seat_dorm`).
- **Straż** (`_guards.mjs`): Rygiel (magazyn), Kordon (brama hali), Zawias (wrota Kuźni), Flara (narożnik antresoli) i Ćwiek (obchód peronu 1 z zajrzeniem do sypialni); na poziomach 3, 6 i 9 dochodzą Stempel, Huk i Jaskółka. Straż ma bursztynową opaskę na ramieniu: to nasi, nie wrogowie.
- **Broń w dłoniach:** pole NPC `rifle` (`HUB_RIFLES`, te same modele co broń gracza, przemalowane bez czerwieni i cyanu). `HubRifle` (`src/scenes/hubRifle.ts`) ustawia karabin w układzie ciała, a ramiona dochodzą do chwytu i łoża przez `hubArms.ts`. Trzy ułożenia — postój, marsz, rozmowa — są w `tuning.hub.rifleCarry` i przechodzą płynnie (`rifleFadeRate`). Broń dłuższa od chwytu do wylotu lufy niż `longReachM` ma w rozmowie osobne ułożenie `talkLong` (skosem przed ciałem), żeby lufa nie wchodziła w rozmówcę ani w podłogę. `rifle` wyklucza siedzenie, leżenie i pisanie.
- **Zagadywanie:** strażnik mijany pierwszy raz w czasie wizyty (`guardGreetM`) mówi kwestię `guard`; między zagadywaniem jest przerwa `guardGreetPauseS`.
- **Sprawdzenie w 30 s:** `?scene=hub&debug=1`, potem `hub tp -26.6 -15 -35 0` (magazyn), `hub tp 18.6 -15.2 45 -4` (sypialnia), `hub tp -25 -3.9 90 0` (brama), `hub talk rygiel`. Testy: `hubGuards.test.ts`, `hubLayout.test.ts`.

## Mentor i poważanie

**Stacja `mentor` (REZONANS).** Czerpnia Seweryna za ścianą zaginionych (`tools/hub/kamienna/_mentor.mjs`, mapa: `docs/maps/hideout.md`).
Panel `src/ui/hub/mentorPanel.ts` pokazuje 17 spelli z obrazkami `public/assets/ui/powers/<id>.webp`, a dla wybranego trzy poziomy obok
siebie: opis, energia, odnowienie, cena, wymagany poziom gracza. Stan kafla (`locked`, `poor`, `available`, `maxed`) i kolumn liczy
`mentorState.ts` bez DOM. Zakup i ulepszenie przechodzą przez okno potwierdzenia, `MetaManager.buyPower`/`upgradePower` i zapis; gdy zapis
się nie uda, panel blokuje dalsze zakupy i pokazuje „Ponów zapis”. Zakup kliknięty w trakcie zapisu poprzedniego (także w Terminalu talentów) czeka na niego, zamiast przepaść. Kupiony spell trafia do pierwszego wolnego slotu. Sloty obsadza się
w tym samym panelu (2, z perkiem `thirdPower` 3); ostatniego spella nie da się wyjąć. Q/E i zakładki pada zmieniają spell, strzałki chodzą
po siatce kafli. „Wypróbuj” prowadzi do `?scene=spell-test&trial=1` (`powers.md`), a powrót stawia gracza przy warsztacie (`?at=mentor`).

**Drobiazgi w izbie** (`src/scenes/hubMentorView.ts`): nieruchome krople, które rozstępują się przed graczem, kamyki, czajnik, filiżanka
i 17 kamertonów w kolejności cennika. Kamerton znanego spella świeci tym mocniej, im wyższy poziom. Zakup puszcza falę. Przy ograniczonym
ruchu nic nie dryfuje. Liczby: `tuning.hub.mentor*`. Całość to instancje bez obrysu, rysowane tylko wtedy, gdy widać izbę.

**Historia Seweryna** (`src/world/hubMentor.ts`, dane `src/data/hub/mentor.pl.json`): rozdziały od poziomu gracza 1 „Stroiciel”, 4 „Wiszące krople”, 8 „Stary teatr”, 12 „Siódme krzesło”, 16 „Uczeń”, 20 „Dziewiętnasty listopada”, 25 „Ćwierć tonu”, 30 „Klucz Adeli”. Wspomnienia
mówi po kolei, każde raz (licznik `hubRecords.mentor`), potem wraca do zwykłych kwestii rozdziału. Każdy spell ma własną kwestię przy zakupie
i przy trzecim poziomie. O Kręgu Echa mówi tylko on; dla reszty stacji to najwyżej bajka.

**Poważanie** (`src/world/hubRespect.ts`, dane `respect.pl.json`): progi od poziomu 1 „Ktoś z zewnątrz”, 5 „Ktoś swój”, 10 „Pewne ręce”, 15 „Nadzieja peronu”, 20 „Filar Kamiennej”, 26 „Legenda Iskry”. Nowy próg ogłasza napis przy wejściu
(`hubRecords.respect`). Mieszkaniec komentuje go od razu przy pierwszej rozmowie (`hubRecords['respect:<id>']`), później kwestia zostaje
w puli. Do `tuning.hub.respectGreetsPerVisit` osób na wizytę rzuca graczowi słowo w przejściu, a pary z listy `conversations` rozmawiają
o nim tylko w swoim progu. Kwestie do gracza nie mogą zdradzać jego płci (test `hubRespect`). Zapis: rekordy opcjonalne, bez nowej wersji.

## NPC

30 postaci (nie wrogowie). Karty postaci, ich sprawy i ton wypowiedzi: `docs/maps/hideout-dialogi.md`. Każda ma własną głowę
z fryzurą, nakryciem i mimiką oraz detale stroju (`npc_residents.glb`, sekcja „Własne postacie”). Tabela pochodzi z danych; goście
kampanii (`after`) dochodzą po misjach.

| id       | kto                                 | position (x; z)     | ruch           | czynność                                    |
| -------- | ----------------------------------- | ------------------- | -------------- | ------------------------------------------- |
| `mira`   | Mira, Mechaniczka                   | −45,8; −4,4         | trasa pingpong | Interact, PickUp_Table                      |
| `wolan`  | Doktor Wolan, Badaczka Rezonansu    | −40,7; 3            | trasa pingpong | Idle_Loop, Interact                         |
| `szron`  | Kapitan Szron, Koordynator operacji | −21,5; −10,4        | miejsce        | Idle_Loop                                   |
| `bajt`   | Bajt, Haker                         | 7,2; 20,2           | miejsce        | Sitting_Idle_Loop                           |
| `tomasz` | Stary Tomasz, Weteran               | −6,4; −17,85        | miejsce        | Sitting_Idle_Loop                           |
| `hela`   | Hela, Kucharka                      | −5,5; −21,3         | trasa loop     | Idle_Loop, Interact, PickUp_Table           |
| `jarek`  | Jarek, Monter sieci                 | −0,2; −17,4         | miejsce        | Sitting_Talking_Loop                        |
| `ewa`    | Ewa, Zwiadowczyni                   | −0,2; −20           | miejsce        | Sitting_Idle_Loop                           |
| `bogna`  | Bogna, Krawcowa                     | 11,4; −10,6 (y 5,5) | miejsce        | Idle_Talking_Loop                           |
| `feliks` | Feliks, Szewc                       | −16,6; 11,4         | miejsce        | Sitting_Idle_Loop                           |
| `lena`   | Lena, Radio Iskry                   | 9; 15,85            | miejsce        | Sitting_Talking_Loop                        |
| `zofia`  | Zofia, Sanitariuszka                | 19,5; −11           | miejsce        | Fixing_Kneeling                             |
| `teo`    | Teo, Były motorniczy                | 0,1; 11,7           | miejsce        | Sitting_Idle_Loop                           |
| `iga`    | Iga, Elektryczka                    | 21,6; 18,4          | trasa pingpong | Crouch_Idle_Loop, Fixing_Kneeling, Interact |
| `marek`  | Marek, Handlarz                     | −9,6; 11            | miejsce        | Idle_Talking_Loop                           |
| `grzes`  | Grzesiek, Wartownik                 | −27,4; 3,4          | trasa pingpong | Idle_Torch_Loop                             |
| `rudy`   | Rudy, Barman                        | 2,4; −16,6          | trasa pingpong | Interact, PickUp_Table, Idle_Talking_Loop   |
| `nina`   | Nina, Szmuglerka                    | −1,5; −18,7         | trasa pingpong | Idle_Talking_Loop, Dance_Loop               |
| `witek`  | Witek, Instruktor walki             | 24,4; −11,4         | trasa loop     | Punch_Jab, Idle_Loop, Punch_Cross           |
| `kuba`   | Kuba, Tragarz                       | −8; −8,45           | trasa pingpong | PickUp_Table, Idle_Talking_Loop             |
| `pawel`  | Paweł, Patrolowy                    | 22; −9,2 (y 5,5)    | trasa pingpong | Idle_Loop                                   |
| `ola`    | Ola, Dziecko z peronu               | 8; 8,46             | trasa loop     | marsz                                       |
| `stas`   | Staś, Dziecko z peronu              | 21; 9               | trasa loop     | marsz                                       |
| `kaja`   | Kaja, Palaczka                      | −17; −9,9           | miejsce        | Sitting_Talking_Loop                        |
| `bruno`  | Bruno, Monter torów                 | −13,4; −9,9         | miejsce        | Sitting_Idle_Loop                           |
| `irena`  | Irena, Była konduktorka             | −18,1; −9,9         | miejsce        | Idle_Talking_Loop                           |
| `olek`   | Olek, Kurier                        | −24; 10,2           | trasa pingpong | Idle_Loop, Interact                         |
| `lucja`  | Łucja, Praczka                      | 7,9; −10,7 (y 5,5)  | miejsce        | Idle_Loop                                   |
| `tadek`  | Tadek, Straganiarz                  | −5; 10,7            | miejsce        | Idle_Loop                                   |
| `wiesia` | Wiesia, Obserwatorka                | 23; −10,9 (y 5,5)   | miejsce        | Idle_Loop                                   |

- **Dane:** `hideout.json` → `npcs: { id, position {x, z, y?}, rotationDeg, animation?, accent, scale?, seat?, route?, look? }[]`
  (`hubNpcSchema`, `src/world/hubSchema.ts`). `rotationDeg` to kierunek patrzenia na podłodze: 0 = +Z (w stronę
  pasażu), 90 = +X, 180 = −Z. `animation` to klip z `public/assets/models/npc_anims.glb` (`Idle_Loop`, `Idle_Talking_Loop`,
  `Idle_Torch_Loop`, `Sitting_Idle_Loop`, `Sitting_Talking_Loop`, `Fixing_Kneeling`, `Crouch_Idle_Loop`, `Interact`, `Walk_Loop`, `Jog_Fwd_Loop`, `Dance_Loop`, `PickUp_Table`,
  `Punch_Jab`, `Punch_Cross`, `Sword_Idle`, `Spell_Simple_Idle_Loop`, `Push_Loop`;
  domyślnie `Idle_Loop`), `accent` ∈ `amber|green|violet|blue|white` (paleta ADR 0006; pięć kluczowych NPC
  zachowuje unikalne akcenty, wśród mieszkańców rozkład amber/green/violet/blue/white wynosi 4/4/4/3/3). Akcenty to kolory
  `#ffae1a`, `#6dff4a`, `#8a5cff`, `#3d7bff`, `#fff1d6`.
- **Wygląd z danych:** opcjonalne `look` zawiera wyłącznie opcjonalne pola:
  `shade` — liczba całkowita 0–9; `headwear` — `none|cap|cap_stripe|beanie|goggles|glasses|headphones|bandana|hood`;
  `torso` — `vest|apron|coat|jacket|hoodie|none`; `prop` — `none|pouches|backpack|wrench|satchel|toolbelt`.
  `torso` wybiera wariant stroju z `npc_civilian.glb` (`npcOutfit`, `src/scenes/hubNpcs.ts`):
  `none` — sama koszula (`top_shirt`), `vest` — koszula + kamizelka (`over_vest`), `apron` — koszula + fartuch
  (`over_apron`: panel od piersi do kolan, pasek na karku, troki), `jacket` — kurtka ze stójką (`top_jacket`),
  `hoodie` — bluza z kieszenią i zsuniętym kapturem (`top_hoodie`), `coat` — płaszcz z połami do kolan i rozcięciem
  (`top_coat`). Zawsze widoczne są `civ_skin` (głowa i dłonie), `civ_pants` i `civ_boots`. `headwear: hood` pokazuje
  kaptur na głowie (`head_hood`, odsłania twarz); pozostałe nakrycia głowy to proste bryły w kodzie na kości `DEF-head`
  (czapki, gogle z okrągłymi szkłami, okulary, słuchawki, bandana). `prop` pokazuje `prop_<nazwa>`: saszetki przy pasie,
  plecak z paskami i ekranikiem, torba na ukos przy lewym biodrze, pas z kieszeniami i narzędziami, klucz.
  Brak odcienia zachowuje dotychczasowy wybór z pierwszych pięciu kolorów według kolejności NPC;
  brak rekwizytu bierze strój roli per id (niżej), brak `torso` daje kamizelkę. Jawne `none` pomija daną część.
  Pięć kluczowych postaci ma w `look` tylko sylwetkę i kolory; ich strój roli jest w `KEY_OUTFITS`: Mira — kamizelka, saszetki i klucz,
  Wolan — płaszcz i gogle, Szron — kurtka z pagonami i naszywką (`role_szron`) oraz czapka z paskiem,
  Bajt — kamizelka, plecak z ekranikiem i słuchawki, Tomasz — kamizelka, saszetki i czapka z naszywką.
  Paleta ma 10 ciemnych odcieni grafitu, granatu, szarości, oliwki, brązu i śliwki: `#3b4254`, `#2f3f66`, `#424856`, `#2c3f63`, `#4a4e5a`,
  `#4b5040`, `#50463c`, `#383c34`, `#55585c`, `#484052` (`look.shade` barwi wierzchnią
  warstwę: kamizelkę, fartuch, kurtkę, bluzę, płaszcz, kaptur; materiał toon z gradientem, dwustronny); sąsiedzi mają różne odcienie.
  Wierzchnia warstwa ma poświatę krawędzi w akcencie: `emisja += akcent · 0,55 · (1 − |dot(normalna, kierunek do kamery)|)^2,6`. Koszule i spodnie
  dobiera deterministycznie id NPC (hash FNV-1a z `id + ':shirt'` / `id + ':pants'`) z `tuning.hub.npcShirtColors` (`#5b5852`, `#4f535a`,
  `#625a50`, `#4a4844`) / `npcPantsColors` (`#20232b`, `#272624`, `#1c2130`); buty, skóra, rekwizyty i metal: `npcBootsColor` `#141416`,
  `npcSkinColor` `#8a8279`, `npcGearColor` `#2f2c28`, `npcMetalColor` `#6d737b` (materiały toon, dwustronne).
  Akcent NPC (bursztyn, zieleń, fiolet, błękit, ciepła biel) to tylko mały świecący detal (zamek kurtki i kamizelki,
  troki bluzy, ekranik plecaka, klamra pasa, naszywka) i słaba poświata krawędzi wierzchniej warstwy; bez czerwieni,
  cyjanu i magenty. Geometrie brył nakryć głowy są współdzielone pomiędzy NPC w jednym `HubNpcs` i zwalniane raz
  przy `dispose`; materiały skóry, butów, koszul, spodni i rekwizytów są wspólne (klucz: kolor).
- **Siedziska:** dla siedzących `position` oznacza punkt na podłodze pod miednicą i środkiem siedziska.
  `seat.heightM` to wysokość jego górnej powierzchni nad tym punktem, a `seat.offset` to wektor od środka tej
  powierzchni do korzenia modelu, w lokalnych osiach NPC. `npcRootPosition` uwzględnia `scale` oraz
  `look.girth` w X/Z. Siedzący obraca kręgosłup, zachowując miednicę nad stołkiem i nieruchome stopy.
  Stojący zaczyna skręt od kręgosłupa do `npcSeatedBodyMaxRad`, potem obraca całe ciało.
  Focus i kolider pozostają przy `position`.
  Pomiar `node tools/hub/measureSeatedPose.mjs` odtwarza klipy `npc_anims.glb` na `npc_civilian.glb` (ten sam
  szkielet i skala co manekin wrogów; podeszwa liczona z `civ_boots`):
  miednica `DEF-hips` ma lokalne położenie `(0,002812; 0,543908; −0,333626) m`, podeszwa `−0,000613 m`.
  Dla obu pętli siedzenia stołek ma wysokość `0,48 m`, offset korzenia `(−0,002812; −0,48; 0,333626) m`;
  miednica leży `0,063908 m` nad siedziskiem, stopy na podłodze. Biurko Bajta ma otwartą przestrzeń na nogi.
  `hubSeating.test.ts` sprawdza prawdziwy klip w 121 próbkach i trzech kątach tułowia: ±0,08 m nad siedziskiem,
  podparcie w X/Z oraz obie stopy i skórkowaną podeszwę przy podłodze.
- **Wygląd (`src/scenes/hubNpcs.ts`, `HubNpcs`):** cywil `public/assets/models/npc_civilian.glb` (Blender,
  `build_npc_civilian` w `tools/blender/build_assets.py`; opis w `docs/assets.md`) na szkielecie manekina UAL — ta sama
  skala, kości i położenie stóp co `enemy_trooper.glb`, więc klipy `npc_anims.glb` i siedziska działają bez zmian.
  Strój to skórowane, dopasowane do sylwetki siatki (koszula/kurtka/bluza/płaszcz, kamizelka/fartuch, spodnie,
  buty, kaptur) zamiast brył przypiętych do pojedynczych kości; dawne prostopadłościany ubioru (`dressBody`:
  kamizelka-pudło, kołnierz, pas, bloki barków, klapy, ładownice) — przyczyna zgłoszonych „kwadratów” — zniknęły.
  `load()` klonuje model, usuwa części spoza `npcOutfit(def)`, podmienia materiały po nazwie (`mat_npc_outer`,
  `mat_npc_shirt`, `mat_npc_pants`, `mat_npc_boots`, `mat_npc_skin`, `mat_npc_gear`, `mat_npc_metal`,
  `mat_npc_accent`) i wiąże wszystkie skórowane części z jednym szkieletem (jedna aktualizacja kości na NPC).
  Tkaniny są dwustronne (otwarte rękawy, brzegi). Klipy bezczynne z `npc_anims.glb` (wycięte z Quaternius UAL CC0 skryptem
  `tools/hub/extractNpcAnimations.mjs`, 2 851 548 bajtów; źródło `tools/blender/sources/ual/`), przesunięte w czasie
  (start klipu = hash(id) · długość klipu) i lekko różne tempem (0,92 + hash(id + `!`) · 0,16), żeby NPC nie byli zsynchronizowani.
  Głowa i szyja obracają się o yaw rozdzielony 60% / 40% (`DEF-head` / `DEF-neck`). Bez modelu (testy, `loadModels: false`) zostają collider i dialog.
- **Obrót do gracza:** w zasięgu `tuning.hub.npcTurnRangeM` NPC obraca głowę i szyję (kości `DEF-head`, `DEF-neck`;
  obrót wokół osi Y świata, `npcHeadMaxRad` 1 rad, prędkość 2,5 × `npcTurnSpeedRadS`) i powoli tułów (`npcTurnSpeedRadS` 2 rad/s, do `npcStandBodyMaxRad` 1,9 rad /
  `npcSeatedBodyMaxRad` 0,5 rad od kierunku bazowego; zasięg `npcTurnRangeM` 4,5 m); po odejściu gracza wraca do pozy bazowej. Czysta logika:
  `updateNpcLook` (`src/world/hubNpcs.ts`).
  Cel spojrzenia to domyślnie gracz; w podsłuchanej rozmowie wieloosobowej (`HubChatter.lookTargetFor`) słuchacze
  patrzą na aktualnie mówiącego uczestnika (także w przerwie między kwestiami), mówiący na najbliższego innego
  uczestnika — tym samym `updateNpcLook` (parametr celu), w dotychczasowych limitach głowy i tułowia. Rozmowy
  jednoosobowe i powitania (`arrival`) patrzą na gracza jak dotąd, a NPC w rozmowie z graczem przez dymek zawsze
  patrzy na niego (dymek ma pierwszeństwo). Podczas dymka NPC z bazą `Idle_Loop` / `Sitting_Idle_Loop` gra
  `Idle_Talking_Loop` / `Sitting_Talking_Loop` (jak mówiący w podsłuchanej rozmowie), potem wraca do bazowej.
- **Kolizja:** statyczny NPC ma nieruchomy collider walca (promień 0,4 m; 1,8 m wysokości, siedzący 1,35 m), grupa świata.
  `focus` NPC wylicza `npcFocusBox` z tego kolidera.
- **Rozmowa:** spojrzenie na NPC w zasięgu pokazuje „[E] Porozmawiaj” z imieniem; E pokazuje u dołu ekranu dymek
  (`HubDialog`, `src/ui/hubDialog.ts`): imię, rola i jedna kwestia na płytce HUD (`hubScreens.css`); wejście wyłączone przy `prefers-reduced-motion`,
  `role="status"`, `aria-live="polite"`, nie przechwytuje myszy; każda nowa kwestia restartuje animację. Kolejne E (na tego samego NPC)
  daje następną kwestię w pętli (`NpcDialogue`, osobny licznik na NPC), dymek znika po `tuning.hub.npcLineS` (5 s) albo
  po odejściu gracza dalej niż zasięg interakcji + 1 m (w płaszczyźnie XZ od pozycji NPC; `hub talk` tego nie sprawdza); rozmowa zatrzymuje
  chodzącego adresata, przerywa podsłuchaną rozmowę i zastępuje poprzedni dymek; otwarcie stacji też go zamyka. Podczas rozmowy podpowiedź
  jest ukryta. Teksty: `src/data/hub/npcs.pl.json` (`{ talkPrompt, npcs: [{ id, name, role, lines[] }] }`, schemat
  `npcTextsSchema`; id muszą pasować do `hideout.json`).

### Własne postacie

`tools/blender/residents.py` z obsadą w `residents_cast.py` buduje `public/assets/models/npc_residents.glb`: 34 osoby, po siatce głowy,
powiek, ust i wargi, detalach stroju z wagami kości `npc_civilian.glb`, rzeczach w dłoniach i uproszczonej głowie `<id>__far`.
Skrypt rzutuje detale na tułów wybrany w `_looks.mjs`, więc po zmianie wyglądu trzeba go uruchomić ponownie
(`blender -b --factory-startup -P tools/blender/residents.py`). W grze (`src/scenes/hubResidents.ts`): mruganie (`npcBlink*`),
ruch ust podczas mówienia (`npcMouth*`), podnoszenie wzroku na gracza (`npcPitch*`), sylwetka `look.girth` 0,85–1,25 i zachowanie barwy
skóry w kolorowym świetle. Pełna twarz i gęsta siatka stroju są widoczne do `npcDetailM` (9 m, margines `npcDetailMarginM`), dalej
zastępuje je wersja uproszczona: strój scalony w jedną siatkę na postać (`src/scenes/hubNpcFar.ts`), z kolorem, obwódką akcentu
i wyrównaniem barwy w atrybutach wierzchołków. Miski, księga i worek znikają dalej niż `propCullM` od kamery. `query('hubNpcHeads')` podaje pozycje głów; portrety: `tools/screens/hideoutPortraits.mjs`.

**Sylwetka, kolory i strój.** `look.physique` (`shoulders`, `arms`, `chest`, `waist`, `hips`, `legs`, `belly`, `bust`) zmienia kształt
manekina i detali stroju tą samą funkcją (`src/scenes/hubPhysique.ts`), razem z położeniem kości ramion; klipy tracą wtedy stałe
położenie ramion. `look.colors` (`outer`, `shirt`, `pants`) wygrywa z `shade`. Wartości trzyma tabela `BODY` w `_looks.mjs`. Każda osoba
ma też jeden element widoczny z drugiego końca hali (naramiennik, peleryna, futro, spódnica), siatkę `<id>__garb` z
`tools/blender/residents_garb.py`; nie znika na dystansie. Po zmianie `_looks.mjs`: `build.mjs`, potem `residents.py`.

### Czynności mieszkańców i skinienie

W [wieczornej kryjówce](http://127.0.0.1:5173/?scene=hub&debug=1&shift=evening) każda z tych osób ma własną pętlę zamiast ogólnych wstawek bezczynności.
Wpisz polecenie w konsoli debug i obserwuj przez 12 s. Jeśli uczestnik właśnie mówi, poczekaj na koniec kwestii.
Punkty obserwacji dotyczą układu wieczornego. Na innych zmianach rozstrzygają aktualna poza i zajęcie.

| Postać | Czynność | Klip | Punkt obserwacji |
| --- | --- | --- | --- |
| Szron | Zatrzymuje patrol dłonią i wskazuje kierunek | `directPatrol` | `hub tp -23.41 -9.3 300 -12` |
| Bajt | Sprawdza i dwukrotnie stuka w lewy nadgarstek | `checkWrist` | `hub tp 5.07 20.77 -75 -19` |
| Bogna | Odmierza rozpiętość dłońmi, śledzi oba końce wzrokiem | `measureSpan` | `hub tp 9.23 -10.98 260 -12 5.5` |
| Lena | Przykłada dłoń do ucha, daje znak drugą ręką | `monitorRadio` | `hub tp 9.57 17.98 15 -19` |
| Teo | Odtwarza ruch hamowania przy pulpicie motorniczego | `pullBrake` | `hub tp -0.65 9.63 200 -19` |
| Marek | Prezentuje towar i zaprasza do straganu | `pitchGoods` | `hub tp -10.55 8.33 200 -12` |
| Kaja | Wyciąga dłonie do ognia i rozciera je | `warmHands` | `hub tp -15.44 -8.34 45 -19` |
| Bruno | Rozciąga barki, unosi ręce i przechyla tułów | `stretchShoulders` | `hub tp -14.96 -8.34 315 -19` |
| Łucja | Dwukrotnie otrzepuje rękawy | `shakeSleeves` | `hub tp 10.07 -10.32 80 -12 5.5` |
| Wiesia | Osłania oczy dłonią i przeszukuje wzrokiem halę | `scanGallery` | `hub tp 23 -8.7 0 -12 5.5` |

- `src/data/hub/npcActivities.json` przypisuje czynność do id. `npcActivitySchema` sprawdza typ pozy, czas pętli i rosnące klucze.
  Każdy klucz to `[sekundy, [pochylenie, skręt, opuszczenie głowy, kierunek głowy], lewa, prawa]`.
  Kąty są w stopniach. Dłoń to `null` dla pozy bazowej lub `[x, y, z, dx, dy, dz]` dla nadgarstka w cm
  względem rzutu miednicy na podłogę i kierunku palców. +X prowadzi w lewo postaci, +Z do przodu.
  `maxTurnRad` ogranicza obrót przy przeszkodach u Bruna i Marka.
- `hubNpcActivity.ts` rozwiązuje ramiona przez `hubArms.ts` raz przy ładowaniu na kopii po dopasowaniu barków.
  Pętla ma dziewięć ścieżek obrotu i domyka się na pierwszym kluczu. Korzysta z dotychczasowego miksera, fazy i tempa danej osoby,
  bez dodatkowych siatek. Sen, leżenie, trasa, klawiatura, karabin i niezgodna poza wykluczają tę warstwę.
  Mówienie przełącza na gestykulację. Przerwane przejście zachowuje wagi i fazę. Sprawdź `hub talk bruno` podczas rozciągania.
- Na tym samym poziomie po złapaniu kontaktu wzrokowego w promieniu `npcNodRangeM` (2,8 m, tolerancja `npcNodConeRad` 0,65 rad)
  wolny NPC kiwa głową raz przez `npcNodDurationS` (0,68 s, `npcNodRad` 0,21 rad). Ponowne skinienie wymaga
  odejścia poza `npcTurnRangeM` lub zmiany piętra. Marsz, rozmowa i sterowane scenki mają pierwszeństwo.
  `query('hubNpcHeads')` podaje `activity` i wagę `nod`. `query('npcs')` zachowuje nazwę bazowego klipu GLB.
- `hubNpcActivities.test.ts` mierzy domknięcie, ruch kończyn i odstęp próbek głowy, łokci, dłoni i palców od bloków
  także przy skręcie. `hubSeating.test.ts` odtwarza skalę sylwetki. Ręcznie sprawdź ubranie, palce i dekoracje bez koliderów.

### Skala, trasy i podsłuchane rozmowy

- `scale` jest opcjonalne (0,55–1,15; domyślnie 1; Ola: 0,68, Staś: 0,6). Skaluje model, promień i wysokość
  walca, focus oraz lokalny `seat.offset`. `seat.heightM` pozostaje fizyczną wysokością istniejącego siedziska.
- `route`: `points` (co najmniej 2 punkty X/Z), `mode` (`loop`, domyślnie, albo `pingpong`),
  `speedMS` (domyślnie `npcWalkSpeedMS`), `pauseS` (domyślnie 0, także w punkcie startowym),
  `moveAnimation` (domyślnie `Walk_Loop`) i `pauseAnimation` (domyślnie animacja NPC albo `Idle_Loop`).
  Punkt może mieć `stop: { pauseS, animation?, yawDeg? }`: postój z czynnością i kierunkiem. Na postoju NPC zerka na gracza,
  a przy bezczynnym klipie lekko obraca tułów; w marszu patrzy przed siebie.
  `position` musi równać się pierwszemu punktowi; trasa wyklucza siedzenie i animacje siedzące.
- `stepNpcRoute` i `NpcRuntime` w `src/world/hubNpcs.ts` działają w stałym kroku bez Three.js/DOM/RNG.
  Stan trasy (pozycja, segment, kierunek, yaw, pozostały postój, ruch) można zapisać jako JSON.
  Tułów obraca się z `npcWalkTurnRadS`. Gracz w stożku kierunku ruchu (`npcYieldConeCos`) bliżej niż
  `npcYieldRadiusM` zatrzymuje NPC do zwolnienia drogi. Strefa kontaktu: NPC też czeka, gdy w następnym kroku odległość pozioma
  od gracza spadłaby poniżej promienia walca NPC (ze `scale`) + `player.capsuleRadius` + `npcContactMarginM`
  (0,15 m), chyba że gracz jest ponad 0,2 m za nim wzdłuż kierunku ruchu; dzięki temu kinematyczny walec
  nie wlecze stojącego obok gracza. Dymek E zatrzymuje adresata i kieruje jego wzrok
  do gracza; po dialogu postać wraca na trasę. Statyczni NPC zachowują dotychczasowy zakres patrzenia,
  ale stan obrotu jest teraz aktualizowany w `step`, a nie w renderze.
- Trasy mają walce na `kinematicPositionBased`, przesuwane przed krokiem świata fizyki; zatrzymują
  character controller gracza tak samo jak statyczne walce. Focus i debug używają bieżącej pozycji.
  Render interpoluje poprzednią i bieżącą pozycję oraz yaw (najkrótszy łuk). Zmiana klipu używa
  `npcAnimFadeS`; klipy stanów, także `PickUp_Table` i `Punch_*`, są zapętlone. Użycie miski uruchamia
  klip `Interact` Heli przy podaniu i odebraniu ramenu (patrz „Ujęcia interakcji”). Ekstraktor zeruje
  poziome translacje kości `root` w `Walk_Loop` i `Jog_Fwd_Loop`: przesunięcie pochodzi tylko z trasy.
  Fazę tych dwóch klipów wyznacza przebyta droga interpolowana z kroku symulacji, z przesunięciem według id.
  Pełny cykl to `npcWalkCycleM` (1,44 m) lub `npcJogCycleM` (5,5 m) razy skala modelu w osi Z.
  Podczas sterowanej zabawy dzieci z kotem czas klipu prowadzi mikser.
- Wstawki animacji (`NPC_IDLE_VARIETY`, `src/world/hubNpcs.ts`): NPC bez trasy, którzy nie mówią (dymek
  ani podsłuchana rozmowa), co `tuning.hub.npcIdleVarietyS` ([18, 45] s; pierwsza wstawka z losowym
  przesunięciem) grają przez `npcIdleVarietyLenS` ([3, 5] s) klip z puli bazowej (`Idle_Loop` →
  `Idle_Talking_Loop`/`Interact`/`PickUp_Table`; `Idle_Talking_Loop` → `Idle_Loop`/`Interact`;
  `Sitting_Idle_Loop` ↔ `Sitting_Talking_Loop`), potem wracają do bazowej; inne klipy bazowe i chodzący
  nie mają wstawek. Losowość z `ctx.rng.fork('hub-npc-idle:<id>')`; rozmowa przerywa wstawkę.
  `query('npcs')` zwraca bieżący `clip`.
- Walidacja sprawdza punkty i odcinki co `npcRouteSampleM` (0,25 m), w `loop` również ostatni→pierwszy:
  podłoga na `playerSpawn.y`, zapas promienia walca od krawędzi i bloków, co najmniej
  `npcRouteStaticClearanceM` (0,9 m) od statycznych NPC. Istniejąca walidacja osiągalności startu pozostaje.
- Odległe od kamery postacie (ponad `npcAnimFarM`, 18 m) krokują mixer co `npcAnimFarFrames` (3) klatki,
  sumując dt. Interpolacja pozycji nadal działa co klatkę; pętla widoków nie tworzy obiektów tymczasowych.
- Cullowanie NPC: siatka ciała ma `frustumCulled` i stałą sferę (`npcBoundsCenterM`, `npcBoundsRadiusM`,
  zweryfikowaną testem na pozach wszystkich klipów); akcesoria na kościach są cullowane domyślnie.
  `HubNpcs.cull(camera)` (po ustawieniu kamery w klatce) testuje sferę NPC z zapasem `npcCullMarginM`.
  NPC poza kadrem krokuje mixer co `npcAnimFarFrames` (bliski) lub `npcAnimHiddenFrames` (20, dalszy niż
  `npcAnimFarM`), sumując dt; wracający do kadru dostaje zaległy dt od razu, bez skoku. NPC nie rzucają
  cieni. Debug: `query('hubNpcVisible')` — liczba NPC w kadrze.
- Siatki na NPC: 3 stałe (skóra, spodnie, buty), 1–4 części stroju (góra, nakładka, akcent), 0–6 rekwizytów
  i 0–5 brył nakrycia głowy — zwykle 6–12 wywołań rysowania. Model ma ok. 7700 trójkątów ze wszystkimi
  wariantami; po usunięciu nieużywanych części NPC rysuje ok. 3,7–4,3 tys. (skóra 1867, spodnie 622, buty 392, góra 744–920).
- Teksty mogą zawierać `conversations: [{ id, npcs: [id], radiusM?, lines: [{ npc, text }] }]`.
  Uczestników jest 1–3, każda kwestia należy do uczestnika, wszystkie id muszą istnieć w układzie;
  scena sprawdza to przez `loadNpcTexts(data, layout.npcs)`.
- `HubChatter` (`src/world/hubChatter.ts`) wybiera rozmowę w `radiusM` (domyślnie
  `chatterRadiusM`, 5 m) od środka bieżących pozycji uczestników. Otwarcie stacji lub dymek E blokuje
  start i przerywa aktywną rozmowę. Kwestia trwa `chatterLineBaseS + chatterLineCharS * text.length`,
  między kwestiami jest `chatterGapS`.
  Rozmowa czeka, aż wszyscy uczestnicy będą najwyżej `chatterSpreadM` (9 m) od siebie, a chodzący przystają do jej końca (`holds`).
  Rozmowa i powitanie z innego piętra (różnica wysokości ponad `chatterFloorM`, 2,6 m) nie docierają do gracza: strop je tłumi.
  Wybór: najpierw rozmowy słyszane najrzadziej, przy remisie te o ostatniej misji (`until`), potem najbliższe — grupa przechodzi przez wszystkie tematy, zanim
  powtórzy pierwszy. Po ostatniej kwestii odnowienie tej rozmowy trwa `chatterCooldownS` (240 s), a inne rozmowy
  z tymi samymi NPC czekają `chatterGroupGapS` (25 s). Wyjście poza promień + `chatterExitMarginM` przerywa; powrót zaczyna od pierwszej kwestii.
  Przerwanie nie nakłada odnowienia. Każda nowa kwestia emituje `hub_chatter_line { conversation, npc, text, point }`, przerwanie aktywnej rozmowy —
  `hub_chatter_stopped`. Rozmowa z graczem (E) zaczyna od wylosowanej kwestii (`NpcDialogue(texts, startAt)`, `Rng`
  z seeda `hub-talk-start`), więc NPC nie wita każdym razem tym samym zdaniem; emituje `hub_npc_talk`.
- Kwestie są tylko tekstowe. Dymek rozmowy z graczem zostaje co najmniej `npcLineS`, a dla długiej kwestii `chatterLineBaseS + chatterLineCharS * długość`.
- Mówca w bezczynności przechodzi w `Idle_Talking_Loop` lub `Sitting_Talking_Loop`, z crossfade;
  po kwestii wraca do swojego klipu. Ruch i inne zajęcia zachowują swój klip. `HubChatterUi`
  (`src/ui/hubChatter.ts`, CSS) rysuje mniejsze, półprzezroczyste napisy nad dymkiem/podpowiedzią (`bottom: 26%`, środek poziomo,
  szerokość do `min(76vw, 760px)`, wypełnienie 0,5 × 0,9 rem, promień 3 px, tło `rgb(9 12 20 / 55%)`, tekst `rgb(239 238 231 / 82%)` 0,95 rem,
  wyśrodkowany), z imieniem (waga 600, kolor akcentu NPC: `#ffae1a`/`#6dff4a`/`#8a5cff`/`#3d7bff`/`#fff1d6`, po nim „: ”). Szafa grająca ma napis „Szafa grająca:” w bieli (`#fff1d6`), miska — „Hela:” w akcencie Heli (amber). DOM zmienia się tylko w renderze i przy zmianie kwestii; wejście jest
  łagodne, a `prefers-reduced-motion` wyłącza animację.
- Strojenie wszystkich nowych parametrów znajduje się w `tuning.hub`, automatycznie widocznym w lil-gui.
- Debug: `hub chatter <id>` wymusza start bez zasięgu i odnowienia (cała wymuszona rozmowa ignoruje
  dystans; E/stacja nadal ją przerywa). `query('hubChatter')` → `{ conversation, npc, text } | null`;
  `query('npcs')` zawiera aktualne X/Y/Z i yaw chodzących NPC.
- Testy: `hubNpcLife.test.ts` (trasy loop/pingpong, postoje, ustępowanie, dialog, determinizm i JSON,
  skala/focus/siedzisko, walidacja tras i rozmów, 17 klipów i brak poziomego ruchu korzenia),
  `hubNpcView.test.ts` (bez WebGL, prawdziwe GLB `npc_civilian.glb`: tylko części stroju z `look`, dokładnie jedna
  góra, brak `BoxGeometry` w stroju, wspólny szkielet części, strój i kolory pięciu kluczowych postaci, kaptur,
  paleta, współdzielenie i zwalnianie geometrii, sfera cullowania na wszystkich wariantach i klipach,
  interpolacja/skala, crossfade, pętle, sumowanie dt odległych mixerów),
  `hubChatter.test.ts` (promień, środek ruchomych uczestników, czas, przerwy, odnowienie, przerwania,
  jedna rozmowa, debug, determinizm), `hubChatterUi.test.ts` (jsdom i brak zbędnych zmian DOM),
  `hubScene.test.ts` z `tests/fixtures/hubLife.ts` (bez DOM: ruch, E/stacja/debug, zdarzenie i kolizja
  skalowanego ciała kinematycznego). Dane produkcyjne nie są potrzebne do demonstracji tych rozszerzeń.

Przykład NPC do `npcs` w układzie (pozycje wymagają wolnej podłogi):

```json
{
  "id": "ada",
  "position": { "x": 0, "z": 0 },
  "rotationDeg": 90,
  "scale": 0.68,
  "accent": "amber",
  "animation": "Idle_Loop",
  "route": {
    "points": [
      { "x": 0, "z": 0 },
      { "x": 4, "z": 0 }
    ],
    "mode": "pingpong",
    "speedMS": 1.3,
    "pauseS": 2,
    "moveAnimation": "Walk_Loop",
    "pauseAnimation": "Idle_Loop"
  }
}
```

Przykład wpisu do `conversations` w tekstach (oba id muszą istnieć w układzie):

```json
{
  "id": "ada_mira",
  "npcs": ["ada", "mira"],
  "radiusM": 5,
  "lines": [
    { "npc": "ada", "text": "Mogę pomóc przy naprawie?" },
    { "npc": "mira", "text": "Podaj mi klucz z półki." }
  ]
}
```

Kontrola ręczna: na `?scene=hub&debug=1` po dodaniu takich danych przez autora układu podejść do trasy,
zasłonić drogę, nacisnąć E przy NPC i odejść. Sprawdzić płynność obrotu/crossfade, brak poślizgu korzenia,
kolizję z dzieckiem, napisy oraz powrót do trasy po dialogu. `hub chatter ada_mira` pozwala sprawdzić napisy
bez czekania na zasięg lub odnowienie.

## Ściana trofeów (stacja `trophies`)

Pamiątki po postępie gracza stoją w śluzie między Kuźnią a halą, więc gracz mija je przy każdym wyjściu. Obiekty świata
(`tools/hub/kamienna/_forge.mjs`): dwie otwarte gabloty i neon `TROFEA` w ciepłej bieli `#fff1d6`.
Na półkach stoi 11 modeli `kz_trophy_*` (`TROPHIES` w `_campaign.mjs`): pięć fabularnych po lewej, sześć za zlecenia po prawej.
Każdy pojawia się po tej samej misji co wpis w panelu; pilnuje tego test `hubCampaign`. Medale za czas są tylko w panelu, a komenda
`hub trophies all` zmienia tylko panel. Interakcja jak przy innych stacjach: spojrzenie + E
→ `hub_station_opened { station: 'trophies' }` → `createTrophiesPanel` (`src/ui/hub/trophiesPanel.ts`).

Dlaczego stacja, a nie rekwizyt `kind: 'trophy'`: blokada ruchu, podpowiedź, pauza i panele w scenie opierają się na `stations.opened`,
a rekwizyt (`hub_prop_used`) nie otwiera nakładki. Dopisano więc `'trophies'` do `HUB_STATION_IDS` (`src/core/metaTypes.ts`; stacje nie
trafiają do zapisu, więc migracja jest zbędna).

### Dane i odblokowanie

- `src/data/hub/trophies.json` (schemat zod: `src/world/hubTrophies.ts`, `loadTrophies`): `text` (nagłówki, kategorie, nazwy medali, `locked` = „???”)
  i `trophies[]` z `id`, `category` (`boss` | `medal` | `side`), `title`, `description` (po polsku) oraz `unlock`:
  - `{ type: 'mission', id }` — misja w `meta.campaign.completed` (kategoria `boss`; misje z walką z bossem: M06 Brandt, M13 dr Lind,
    M14 dowódca Orbis, M02 Egzekutor, M20 rdzeń Chóru);
  - `{ type: 'speedrunMedal', id, tier }` — `meta.speedrun[id].medal` co najmniej `tier` (bronze < silver < gold); widok pokazuje najwyższy zdobyty medal (kategoria `medal`);
  - `{ type: 'sideMission', id }` — misja w `meta.sideMissions.completed` (kategoria `side`, zlecenia R23).

  Walidacja: unikalne `id`, kategoria zgodna z typem warunku. Nowa pamiątka = nowy wpis w pliku; test sprawdza, że `unlock.id` wskazuje istniejącą misję właściwego rodzaju.

- `evaluateTrophies(defs, meta)` i `trophyStatus` to czyste funkcje ze stanu `MetaState` (`campaign`, `speedrun`, `sideMissions`) — pamiątki nie mają własnego zapisu.
- Panel: nagłówek, licznik „Zdobyte: X z Y” (`role=status`), sekcje kategorii, karty fokusowalne (strzałki, Home/End). Zdobyte: ikona w kolorze
  kategorii (boss bursztyn, zlecenie ciepła biel, medal: złoto `#ffae1a`, srebro `#c9d2de`, brąz `#b9823f`), tytuł, opis; zablokowane: szara sylwetka, „???”
  i „Jeszcze nie zdobyte.” bez ujawniania tytułu. Brak czerwieni, cyanu i magenty. Odświeżenie po zdarzeniach meta jak w pozostałych panelach.
- Kontrola w 30 s (`?scene=hub&debug=1`): `hub tp -31 -2.6 0 0` (kamera na gabloty), `hub trophies all`, `hub open trophies`; `hub trophies off` wraca do stanu z zapisu.
- Testy: `tests/unit/hubTrophies.test.ts` (schemat, odblokowanie z zapisu, medale, panel, flaga debug), `hubScene.test.ts` (komenda; wspólny test stacji
  sprawdza spojrzenie i E także dla `trophies`), `hubLayout.test.ts`, `hubMap.test.ts`.

## Nakładki (`HubScreens`)

Interfejs `show(station, actions) / hide() / dispose()` wstrzykiwany przez opcję `screens` (w testach atrapa).
`HtmlHubScreens` (`src/ui/hubScreens.ts` + `hubScreens.css`) hostuje panele stacji (sekcja „Panele stacji”);
stacja bez fabryki w rejestrze (`arena`) pokazuje tytuł, opis i przyciski trybów, w tym
przycisk „Przejdź na poligon” → `?scene=arena` (tylko `arena`) oraz „Zamknij” (Esc też zamyka, zdarzenie `keydown` na `window`,
bez powtórzeń). Stacja z panelem pokazuje tytuł (bez opisu), panel, „Zamknij” i podpowiedź „Esc zamyka okno. Spójrz na stację i naciśnij E,
by otworzyć ją ponownie.”; fokus trafia na pierwszy przycisk panelu (poligon: pierwszy przycisk). Nawigacja zachowuje `?debug=1`
(i tryb lite FX). Teksty: `src/data/ui/meta.pl.json`, sekcja `hub` (tytuły: „Terminal talentów”, „Warsztat”, „Tablica misji”, „Poligon”, „Ściana trofeów”;
opisy: talenty — „Punkty talentów zdobywasz przy awansie. Wydasz je na perki Rezonanta, Strzelca i Walki wręcz.”, warsztat — „Za NOX kupisz
trwałe odblokowania broni, mocy, ostrzy, miejsc ekwipunku i modułów. Cena jest przy zakupie.”, misje — „Tu wybierzesz sektor i Poziom zagrożenia,
a stąd wyruszysz na run.”, poligon — „Tunel prowadzi na poligon treningowy: fale wrogów bez stawki.”).
Wygląd: `ui-screen` pod paskiem meta, zasady w [ui.md](ui.md) („Język wizualny okienek”). `HubScreens` ma opcjonalne `refresh()`: scena woła je po zdarzeniach meta, a nakładka przekazuje je
do otwartego panelu.

## Plan stacji

Klawisz M (akcja `map`, `src/data/inputBindings.json`; M było wolne, więc Tab nie jest potrzebny) przełącza nakładkę
„Plan stacji Kamienna” (`src/ui/hubMap.ts` + `hubMap.css`, ten sam język „wizjera” co mapa sektorów).

- Dane: opcjonalne `zones: { id, label, rect { x0, z0, x1, z1 }, color? }[]` w `hideout.json` (schemat `hubZoneSchema`
  w `hubSchema.ts`). Prostokąty są w osiach świata (x0 < x1, z0 < z1), muszą mieścić się w obrysie bloków układu,
  `id` są unikalne, `color` to wyłącznie `amber|green|violet|blue|white` (domyślnie `white`; cyan, czerwień i magenta
  są zarezerwowane). Strefy (13): `hall` Hala Kamienna, `forge` Kuźnia, `lock` Śluza trofeów, `platform_n` Peron 1, `tracks` Kanał, `platform_s` Peron 2, `mezzanine` Antresola, `gallery_s` Zejście z kładki, `bar` Bar Ostatni Kurs, `server` Serwerownia i radio, `power` Pompy, `memorial` Ściana zaginionych, `portal_e` Tunel na poligon. Strefy zagnieżdżone (np. Antresola w hali) są rysowane później, więc leżą na wierzchu.
- Model: `hubMapModel(layout, playerPos, playerYaw)` w `src/world/hubMap.ts` (czysta funkcja). Plan północą w górę (−Z u góry, +X w prawo), współrzędne x i y w 0..1 osobno dla osi względem obszaru stref z marginesem `tuning.hub.mapPaddingM`; proporcje niesie `aspect` (ramka UI ma te same proporcje i może być szersza niż wyższa). Strefy są posortowane od największej, więc zagnieżdżone rysują się nad rodzicem. Podpis strefy (`caption`) leży w lewym górnym rogu, a gdy zajmuje go strefa zagnieżdżona albo stacja, w prawym; strefa węższa niż 5 m lub płytsza niż 3 m nie ma podpisu (tylko `<title>`; progi w `tuning.hub.mapLabel*`). Zwraca też stacje (kolor napisu: misje bursztyn, warsztat zieleń, talenty fiolet, poligon błękit), rekwizyty (bez siedzisk) jako punkty w środku ich `focus` i gracza (punkt, `headingRad` = −yaw). Obszar planu to obwiednia stref z marginesem 2 m. NPC nie są na planie. Podpisy stacji: na ciemnej podkładce pod, nad albo obok znacznika, w pierwszym układzie, w którym żaden nie zasłania innego podpisu ani znacznika (`placeLabels`). Podpis strefy łamie się na słowa i maleje, żeby zmieścić się w jej prostokącie (`wrapCaption`). Drobne sprawy leżą w wolnej prawej dolnej ćwiartce planu. Strefa przykryta w obu rogach przez własne części (hala) nie ma podpisu.
- UI: SVG o wysokości `viewBox` 100 (szerokość = 100 × `aspect`) budowany raz przy pierwszym otwarciu (obrysy stref 1,5 px w kolorze strefy
  `amber #ffae1a`, `green #6dff4a`, `violet #ad92ff`, `blue #7aa4ff`, `white #fff1d6`, wypełnienie `rgba(5,10,20,.72)`; podpisy 2,3 jednostki, wielkie litery,
  krycie 0,75; znaczniki stacji — kółko r 1,6 z obwódką w kolorze stacji i podpisem 3,2 jednostki na podkładce; kropki rekwizytów r 0,7 `#a9bccb`;
  znacznik gracza — czworokąt o wierzchołkach (0; −2,2), (1,6; 1,6), (0; 0,7), (−1,6; 1,6), obrócony o `headingRad`, w cyanie `#00e5ff`); ramka planu ma proporcję `aspect` i szerokość
  `min(90vw − 50px, (80vh − 150px) · aspect)`; nad ramką nadtytuł „KRYJÓWKA ISKRY // PLAN” i tytuł „Plan stacji Kamienna” (`600 24px`, cyan), w rogu
  „↑ Północ”, pod ramką legenda (Stacja, Rekwizyt, Ty) i podpowiedź „M — zamknij”; nakładka `z-index 95`, tło z siatką 32 px; w `render()` scena przesuwa wyłącznie znacznik gracza
  (strzałka w cyanie), tylko gdy plan jest otwarty. `role="dialog"`, `aria-label`, `pointer-events: none`. Teksty:
  `src/data/ui/meta.pl.json`, `hub.map`.
- Zachowanie: plan nie zatrzymuje symulacji i nie rusza pointer locka; zamyka go M, Esc (własny nasłuch `keydown`), otwarcie stacji
  (`hub open`, E). Otwarty plan blokuje interakcję (E, uderzenie w worek) i chowa podpowiedź. Przy otwartej stacji
  albo trwającej rozmowie z NPC M nic nie robi.
- Debug: `hub map` (przełącza), `query('hubMap')` → `{ open }`. Testy: `tests/unit/hubMap.test.ts`,
  `hubMapUi.test.ts`, `hubScene.test.ts`, e2e `hub: hub map ...`.

## Menu główne

`src/ui/mainMenu.ts` (tytuł „NEORYDER”, podtytuł „Wybierz swoją ścieżkę przez sektor.”): „Samouczek” (→ `?scene=tutorial`, polecany — dodatkowa
podpowiedź „Nowy gracz? Zacznij tutaj” — gdy nie ma zapisu meta i samouczek nie jest ukończony), „Kryjówka” (główny przycisk → `?scene=hub`), „Kontynuuj run” (→ `?scene=run&continue=1`,
nieaktywny bez zapisu; linia statusu: „Warstwa: N · Zdrowie: M”, „Brak zapisanego runu”, „Nierozliczony run — …”), „Poligon” (→ `?scene=arena`), „Ustawienia”. „Nowy run (presety)”
z polem seeda, `BuildSelect` i przycisk „Sceny debug” (→ `?scenes=1`, z `debug=1`, jeśli był) pojawiają się tylko w
trybie debug (`?debug=1` albo `npm run dev`). Bez `?scene=` gra zawsze pokazuje menu gry; lista scen debug jest pod
`?scenes=1` (tylko w trybie debug, `src/ui/sceneMenu.ts`).

## Debug

- `hub open <talents|workshop|missions|arena|trophies>`, `hub close`;
- `hub trophies <all|off>` — widok ściany trofeów z wszystkimi pamiątkami (flaga `trophyDebug.unlockAll`, bez zmiany zapisu; czyszczona przy `dispose`);
- `hub look <talents|workshop|missions|arena|trophies|npc|propId>` — obraca kamerę na środek bryły `focus` stacji, NPC (id z
  `hideout.json`; cel o 0,35 m wyżej niż środek bryły) albo rekwizytu w następnym kroku;
- `hub talk <npc>` — pokazuje kolejną kwestię NPC bez patrzenia na niego (nie wymaga bliskości; znika po 5 s; odrzucane przy otwartej stacji);
- `hub use <propId>`, `hub sit <seatId>`, `hub stand`, `hub arrive <firstVisit|victory|death>`, `hub chatter <id>`, `hub kidscat`, `hub cat`,
  `hub rat`, `hub train`, `hub dip`, `hub map` — opisane przy odpowiednich systemach;
- `hub tp <x> <z> [yawDeg] [pitchDeg]` — teleport gracza (yaw 0 patrzy w −Z; ruch myszy symulowany w następnym
  kroku); teleport nie otwiera nakładki;
- `query('hubStation')` (otwarta stacja albo `null`), `query('hubFocus')` (stacja w celowniku albo `null`),
  `query('hubNpc')` (id NPC w celowniku albo `null`), `query('hubTalk')` (bieżąca kwestia `{ id, name, role, line }`
  albo `null`), `query('npcs')` (`id`, `x`, `y`, `z`, `bodyYaw` i bieżący `clip` NPC),
  `query('playerPos')`, `query('stations')` (`id`, `x`, `z`, `radius`), `query('meta')`
  (stan meta), `query('savePending')` (zapis z ekranu kryjówki w toku), `query('achievements')` (stan naszywek), `query('level')` (poziom, XP, `talentPoints`, `freePoints`),
  `query('hubChatter')` (bieżąca linia podsłuchanej rozmowy albo `null`), `query('hubNpcVisible')` (liczba NPC w kadrze),
  `query('hubFauna')`, `query('hubKidsCat')`, `query('hubPower')`, `query('hubAmbience')`, `query('hubArrival')`, `query('horizon')`;
- komendy meta (`registerMetaCommands`): `meta state|xp|data|threat|unlock all|reset`; `meta threat <n>` ustawia
  `threat.max` (odblokowanie kolejnych Poziomów zagrożenia bez grania); po każdej komendzie pasek i panel się odświeżają;
- `hub campaign <missionId...|clear>`, `hub arrive mission <missionId>` — patrz „Kryjówka po misjach”;
- `hub cull on|off`: wycinanie niewidocznych wnętrz (off rysuje wszystko);
- `hub map` — przełącza plan stacji, `query('hubMap')` → `{ open }`;
- `hub sit <seatId>` / `hub stand` — siadanie i wstawanie (patrz „Siadanie”), `query('hubSeat')` → id siedziska albo `null`,
  `query('playerLook')` → `{ yaw, pitch }`;
- `reset` wraca na `playerSpawn`.

## Zwierzęta

Układ zwierząt: `fauna` w `hideout.json`
(`HubLayout.fauna`, walidacja w `hubSchema.ts`; trasa kota jak trasy NPC: podłoga, poza blokami, min. 0,6 m od
statycznych NPC). Liczby w `tuning.hub` (`cat*`, `rat*`, `fauna*`).

- Kot stacji „Węgielek”: `fauna.cat` = `route` (22 punkty X/Z, pętla zamknięta ostatni→pierwszy, start (−14,5; 12,5): peron B przy beczce
  Tomasza i barze, kładka (x 4,5…5,5), korytarz północny, odnogi do budki z makaronem (−14; −16) i kwater (−4,5; −14,5)), `restS` [4, 12] s,
  `speedMS` 0,75 (domyślnie `catSpeedMS`). Idzie do kolejnego punktu i odpoczywa losowo `restS`: z szansą `catGroomChance` 0,3 myje się
  (`groom`), inaczej z szansą `catLieChance` 0,4 leży, w pozostałych przypadkach siedzi; w marszu co [`catGroomIntervalMinS`, `catGroomIntervalMaxS`]
  = [12; 28] s z tą samą szansą 0,3 przystaje się umyć na [`catGroomMinS`, `catGroomMaxS`] = [1,5; 3] s. Po rozpoczęciu odpoczynku, gdy minęło
  `catMeowCooldownS` (25 s, pierwszy raz od startu), z szansą `catMeowChance` 0,16 miauczy (`hub_fauna_sound { kind: 'meow' }`).
  Zatrzymuje się, gdy gracz jest bliżej niż `catYieldM` 0,8 m w kierunku jego ruchu (cos kąta ≥ `catYieldConeCos` 0,3); gdy gracz biegnie
  w jego stronę (sprint: prędkość ≥ `catRunThresholdMS` 8 m/s, chód 7, sprint 11; stożek `catApproachConeCos` 0,6) bliżej niż `catFleeM` 2 m, odbiega o `catFleeSideM`
  1,1 m w bok (losowa strona, tylko po bezpiecznej podłodze) z prędkością `catFleeSpeedMS` 2,4 m/s i wraca na punkt opuszczenia trasy;
  kolejna ucieczka dopiero po `catFleeCooldownS` 4 s. Ciało: promień `catRadiusM` 0,22 m, wysokość `catHeightM` 0,6 m, odstęp od NPC
  `catStaticClearanceM` 0,6 m.
- E przy podpowiedzi „Pogłaszcz Węgielka” rozpoczyna ujęcie z graczem. Zasięg poziomy wynosi 2,2 m. Węgielek kładzie się i miauczy raz. W fazie głaskania przechyla głowę i mruczy. `hub cat` ustawia go 2 m przed graczem, a `hub look cat` kieruje na niego wzrok.
- Dzieci przy kocie (`src/world/hubKidsCat.ts`, `KidsCatEncounter`; `tuning.hub.kidsCat*`): gdy Węgielek odpoczywa
  (siedzi, leży, myje się) w zasięgu `kidsCatRangeM` od `ola` lub `stas` i minęło odnowienie `kidsCatCooldownS`,
  dziecko schodzi z trasy, podchodzi truchtem na `kidsCatStandM` od kota (tylko gdy odcinek leży na podłodze fauny,
  inaczej stoi na trasie), patrzy na kota i kuca (`Crouch_Idle_Loop`) przez `kidsCatPetS`, po czym wraca w punkt
  zejścia i biegnie dalej. Drugie dziecko w `kidsCatJoinM` od kota dołącza z drugiej strony. Kot nie reaguje na dzieci;
  gdy przestanie odpoczywać (np. ucieczka przed graczem), dzieci wracają na trasę. Raz na spotkanie scena wymusza
  rozmowę `ola_stas_cat` (promień 0,001 m, żeby sama się nie włączała), o ile nic innego nie trwa i gracz jest w
  `chatterRadiusM`. Debug: `hub kidscat`, `query('hubKidsCat')` → `{ active, kids, cooldownLeft }`.
- Szczury: `fauna.rats` = 3 pasy `{ from, to }` na stałym poziomie: dwa wzdłuż pasażu (y 0; x −19…19 przy z 7,25 oraz
  19…−19 przy z 7,55) i jeden pod ścianą targu (x −33,5; z 10…14; y 0); co `intervalS` [8; 18] s przebiega losowy pas (2,5–3,5 m/s,
  zrywy `ratBurstFraction` 0,12 przy `ratBurstHz` 8) i znika; nieudana próba ponawiana co `ratRetryS` 1 s; gdy gracz jest bliżej niż 3 m od startu pasa, wybierany jest inny pas albo czekanie;
  maksymalnie 2 naraz (pooling).
- Wygląd kota (`src/scenes/hubFauna.ts`): model `public/assets/models/hub_cat.glb` (Blender, `build_hub_cat`; opis
  w `docs/assets.md`) — czarny, fasetowany low-poly kot ze szkieletem (biodra, kręgosłup, pierś, szyja, głowa, cztery
  łapy po 3–4 kości, ogon w 4 członach), bursztynowe oczy z delikatnym blaskiem (`catEyeColor`, `catEyeGain`),
  futro w toon `catColor` ze słabą poświatą krawędzi (`faunaRimColor`, `catRimGain`). `HubFauna.load()` wczytuje model
  (bez modelu — testy, `loadModels: false` — kot nie ma widoku, symulacja i mruczenie działają). `AnimationMixer`
  odtwarza klipy wybrane przez `catClip(stan)`: `sit` / `lie` / `groom` przy odpoczynku i myciu, `walk` w ruchu
  (`walk`, `flee`, `return`), `idle` gdy kot stoi na trasie (np. czeka, aż gracz zejdzie z drogi). Tempo `walk` =
  prędkość ruchu / `catWalkClipSpeedMS` (prędkość łap w klipie, bez poślizgu), najwyżej `catWalkMaxTimeScale`;
  zmiana klipu przenika się przez `catAnimFadeS` (0,3 s; `catWalkClipSpeedMS` 0,55 m/s, `catWalkMaxTimeScale` 2,5). Mixer idzie czasem symulacji kota (interpolowany `ageS`), więc
  pauza zatrzymuje animację. Kolory: `catColor` `#25282d`, oczy `catEyeColor` `#ffae1a`, poświata krawędzi `faunaRimColor` `#fff1d6`.
- Wygląd szczurów: proceduralne siatki z prymitywów (ciało, głowa z uszami i oczami, łapy i ogon kołyszące się z dystansem, współdzielone
  geometrie), `ratColor` `#34312f`; render interpoluje stan.
- Dźwięk: mruczenie `purr` (ruchome źródło ambience: promień 3 m, gain 0,2 tylko gdy kot odpoczywa, 0 w marszu), rzadkie miau i pisk szczura przez
  zdarzenie `hub_fauna_sound` (zob. `audio.md`, `api.md`).
- Debug: `hub cat` (kot 2 m przed graczem, odpoczynek), `hub rat` (przebieg najbliższym pasem),
  `query('hubFauna')` → `{ cat: { x, z, state } | null, rats }`.

## Zdarzenia i stan

Zdarzenia `EventBus` kryjówki: `hub_station_opened { station }`, `hub_prop_used { prop, kind }`, `hub_chatter_line { conversation, npc, text }`,
`hub_fauna_sound { kind: 'meow' | 'rat', point }`, `hub_train_passed { durationS }`, `hub_power_dip { durationS }` oraz `camera_shake` (pociąg);
zdarzenia meta (`meta_rewards`, `level_up`, `talents_changed`, `unlock_purchased`, `loadout_changed`, `threat_selected`) odświeżają pasek i panel.
Trwały stan kryjówki to wyłącznie meta (`SaveStore`, IndexedDB; zapis przez panele) i klucz `neoryder.hub.greeted` w `localStorage` (ostatnio
przywitany kontekst przybycia); stan chodzących NPC, zwierząt, pociągu i spadków napięcia nie jest zapisywany.

## Testy

`tests/unit/hubLayout.test.ts` (walidacja układu: stacje w granicach i osiągalne, strefy rozłączne, paleta, zasoby),
`hubStations.test.ts` (ray–AABB, zasięg, najbliższe trafienie, otwieranie na żądanie), `hubPrompt.test.ts` (jsdom, podpowiedź),
`hubScene.test.ts` (scena bez DOM: spojrzenie i zbocze E, komendy, zatrzymanie ruchu, przejście przez pasaż,
nawigacja, `dispose` bez subskrypcji, meta, NPC: cel `hubNpc`, kwestie w pętli, wygasanie dymka, kolidery, obrót),
`hubNpcs.test.ts` (teksty NPC, kolejność kwestii, `focus` z kolidera, `selectHubTarget`, `updateNpcLook`),
`hubCatView.test.ts` (prawdziwy `hub_cat.glb`: szkielet, pięć zapętlonych klipów, łapy i tułów przy podłodze w każdym
klipie, prędkość łapy w podporze klipu `walk` = `catWalkClipSpeedMS`, mapowanie stanów kota na klipy),
`hubDialog.test.ts` (jsdom, dymek), `hubScreens.test.ts` (jsdom, hostowanie paneli),
`missionsPanel.test.ts`, `metaBar.test.ts`, `mainMenu.test.ts`, `hubFauna.test.ts`, `hubKidsCat.test.ts`, `hubPowerDip.test.ts`,
`hubStationMarkers.test.ts`, `hubStaticBatch.test.ts`, `hubNpcIdleVariety.test.ts`, `hubNpcConversationLook.test.ts`, `achievementsUi.test.ts`;
`mentorPanel.test.ts` (zakup, ulepszenia, blokady, sloty, ponowienie zapisu), `hubMentor.test.ts` i `hubRespect.test.ts` (progi, lore,
rodzaj gramatyczny), `hubMentorView.test.ts` (krople, kamertony, ograniczony ruch);
e2e: `tests/e2e/hub.spec.ts`, `tests/e2e/mentor.spec.ts` (zakup klawiaturą i odświeżenie, próba spella, panel w trzech rozmiarach).
Ręcznie: `?scene=hub&debug=1`, `hub tp -43.2 -4 180` — brak podpowiedzi mimo zasięgu; `hub look talents` —
podpowiedź „E TALENTY”; E otwiera, Esc zamyka, kolejne E ponownie otwiera. Sprawdzić też tablicę misji,
warsztat i poligon oraz zasięg i margines brył interakcji (parametry `hub` w lil-gui).
Ze strefy stacji: `hub tp <x> <z>` z `query('stations')` i `hub look <stacja>` — podpowiedź widoczna, E otwiera.

### Terminal talentów

`src/ui/hub/talentsPanel.ts` (+ `talentsPanel.css`) eksportuje `createTalentsPanel: HubPanelFactory` (kontrakt:
`src/ui/hub/hubPanel.ts`). Panel czyta i zmienia wyłącznie `MetaManager`; montuje go nakładka stacji `talents` (tytuł „Terminal talentów”).

- Zakładki: Rezonant, Strzelec, Walka wręcz (z liczbą wydanych punktów) i „Naszywki Iskry”. Q/E, LB/RB i strzałki przełączają je tak jak w innych panelach.
- W zakładce trzy ścieżki, jedna pod drugą. Każda ma nazwę, zdanie o stylu gry, postęp „n/5” i pięć perków z obrazkami połączonych linią.
- Stan perka widać po obrazku, znaku i tekście, nie samym kolorze: kupiony (pełny kolor, podpis „kupiony”), dostępny (jasna obwódka, koszt), za mało punktów (obrazek widoczny, koszt przygaszony), zablokowany (obrazek ściemniony, kłódka).
- Panel boczny: wolne punkty, „Wydane: n z m”, poziom, duży obrazek, opis z liczbami z danych, powód blokady i przycisk „Kup · N pkt”. Klik lub fokus wybiera perk, kupuje dopiero przycisk; Enter lub przycisk pada na dostępnym perku przenosi fokus prosto na zakup.
- Strzałki lewo/prawo chodzą po ścieżce, góra/dół między ścieżkami. Fokus po zakupie wraca na perk.
- Reset: „Resetuj talenty” → modal z potwierdzeniem → wszystkie punkty wracają do puli. Przycisk jest nieaktywny, gdy nic nie kupiono.
- Stan perka liczy czysta funkcja `talentNodeState(place, view)` (`src/ui/hub/talentState.ts`): `bought`, `available`, `points`, `locked`. Testy: `tests/unit/talentsPanel.test.ts`.
- Kolory zakładek: Rezonant magenta, Strzelec bursztyn, Walka wręcz cyan. Ograniczony ruch wyłącza puls i animację zakupu. Teksty: `src/data/ui/talents.pl.json`, obrazki: `public/assets/ui/perks/<id>.webp`.

### Naszywki Iskry (zakładka terminalu)

`src/ui/hub/achievementsPanel.ts` (+ `achievementsPanel.css`), teksty `src/data/ui/achievements.pl.json`, dane i reguły: [achievements.md](achievements.md).
Nagłówek „Naszywki Iskry”, licznik „Zdobyte: X z Y” (`role=status`), wstęp („Naszywki to pamiątki z runów. Każda daje jednorazową nagrodę, a niektóre
pozwalają kupić rzadkie odblokowania w warsztacie.”), potem sekcje kategorii „Walka”, „Ścieżki”, „Misje i tryby”, „Progres” z siatką kart. Karta: ikona
(`createAchievementIcon`), tytuł, opis; niezdobyta (`data-state="missing"`, szara) pokazuje dodatkowo podpowiedź (`hint`); licznikowa — pasek postępu
(`progressbar`) i „current / target”; zawsze „Nagroda: 10 NOX” (nazwa nieodmienna) albo „Nagroda: sama naszywka”; jeśli
`unlocks.json` wiąże z nią zakup (`requiresAchievement`) — „Pozwala kupić: <przedmiot>”. Karty są fokusowalne (roving tabindex, strzałki, Home/End);
zdobyte świecą bursztynem. Odświeżenie przebudowuje DOM, zachowując fokus karty po `id`.

### Warsztat

`createWorkshopPanel` (`src/ui/hub/workshopPanel.ts`, kontrakt `HubPanel`) to samodzielny panel stacji `workshop` (tytuł „Warsztat”);
podpięty w rejestrze paneli sceny kryjówki. Nagłówek pokazuje NOX i poziom gracza.

- **Arsenał (zakładka `weapon`, dawniej „Bronie”):** na górze pasek slotów 1/2/3 (`loadoutSlots`: numer klawisza, nazwa slotu,
  przedmiot albo „Pusty slot” z przerywaną ramką, kategoria broni); kafelek wybiera przedmiot ze slotu, pusty — pierwszą broń
  pasującej sekcji. Pod nim trzy sekcje z numerem klawisza i podpowiedzią: „Walka wręcz” (ostrza: kup / „Wybierz to ostrze”;
  założone ma stan „Ostrze w slocie 1” bez przycisku), „Broń główna” i „Broń podręczna”, w sekcjach broni podgrupy kategorii
  w kolejności `weaponCategories.json` (Karabiny, Pistolety maszynowe, Strzelby, Snajperki i kusze, Broń energetyczna,
  Granatniki; Pistolety, Rewolwery). Założone pozycje mają plakietkę „Slot N”. Karta broni: „Broń główna · Karabiny”,
  porównanie z bronią z jej slotu (pusty slot 2 = same wartości) i przycisk „Załóż w slot N” dla każdego pasującego slotu
  (broń główna z perkiem Podwójny arsenał — dwa przyciski) z notką „Slot N — Zastąpi: <broń>”; posiadana założona — „Odłóż
  z ekwipunku” (ostatniej broni palnej nie da się odłożyć). Ostrzy nie ma już w zakładce Odblokowania.

- **Odblokowania:** lista pogrupowana (Bronie, Moce, Ostrza, Sloty, Moduły — grupa pojawia się, gdy ma wiersze) wg `unlocks.json`; w grupie
  posiadane (w tym startowe spoza listy zakupów) na początku. Wiersz: nazwa, cena („140 NOX” — liczba i nazwa waluty
  z `currency`) i stan: „Posiadane”, „Wymaga naszywki: <tytuł>” (z ikoną kłódki), „Wymagany poziom N”, „Za mało NOX”
  (kolejność sprawdzeń jak w `buyUnlock`: naszywka, poziom, NOX) albo aktywny przycisk „Kup”. Niedostępny przycisk ma `disabled`.
  Kup → `buyUnlock` → `ctx.save()` → odświeżenie. Id odblokowań mają postać `<rodzaj>:<klucz>` (`weapon:`, `power:`, `blade:`, `slot:`, `module:`).
- **Ekwipunek:** sekcja „Ekwipunek” zawiera kolejno:
  - „Podgląd broni”: obracany podgląd 3D wybranej broni z założonymi modułami (`WeaponPreview`, canvas 360 × 220 px, kamera FOV 28°, widok 3/4 z lekkim
    nachyleniem 0,12 rad; przeciąganie obraca (czułość 0,011 rad/px w poziomie, 0,006 w pionie, nachylenie ≤ 25° i wraca z prędkością 2,5/s); po 3 s
    bezczynności autoobrót 15°/s, przy `prefers-reduced-motion` bez autoobrotu). Bez WebGL2 zamiast płótna: „Podgląd 3D niedostępny w tej przeglądarce.”.
    Przy więcej niż jednej broni w ekwipunku nad podglądem są przyciski wyboru broni (grupa „Broń w podglądzie”); domyślnie pierwsza broń ekwipunku.
  - Pasek slotów 1/2/3 (jak w Arsenale).
  - „1 · Walka wręcz”: przyciski (`aria-pressed`) dla odblokowanych ostrzy widocznych w danych (wybór dokładnie jednego). Domyślne ostrze to „Ostrze plazmowe”. Bliźniacze i dwustronne są ukryte również w Arsenale i Odblokowaniach. Zapis zachowuje ich wcześniejsze odblokowania, a przy wczytaniu zamienia założone ukryte ostrze na plazmowe.
  - „2 · Broń główna” i „3 · Broń podręczna” (z perkiem „Podręczna / druga główna”): listy `ui-select` (`data-gun-slot`) z „Pusty slot” i posiadanymi
    broniami pasującymi do slotu (opis pozycji = kategoria). Wybór → `equipWeaponLoadout` (wypiera zawartość slotu), „Pusty slot” → `unequipWeaponLoadout`;
    zdjęcie ostatniej broni palnej daje status „W ekwipunku musi zostać co najmniej jedna broń.”. Usunięta broń traci dodatki.
  - „Moce”: przełączniki z limitem `powerSlots` (licznik „Moce: 1/2”; kolejność wyboru = kolejność slotów, obok wybranych „Slot N”). UI blokuje ponad limit
    („Limit slotów wyczerpany”) i odznaczenie ostatniej pozycji („Wymagana co najmniej jedna pozycja”), zanim zmiana trafi do `setLoadout`.
  - Pod grupą broni dla każdej wybranej broni sekcja modułów (nagłówek „Slot N · <broń>”) z trzema listami: „Wylot”, „Ogniwo”, „Optyka” (opcje „— brak —” oraz odblokowane i pasujące
    do broni moduły danego slotu; pod listą opis wybranego modułu). Zmiana → `nextModuleLoadout` (moduły sortowane wg kolejności slotów) → `setLoadout`.
    Każda zmiana → `setLoadout` → `save` → odświeżenie (z zachowaniem fokusu po `data-key`).
- **Błędy:** `Error` z `MetaManager` (lub z zapisu) trafia do linii `role="status"` (bez wyjątku: „Operacja nie powiodła się.”); stan zostaje bez zmian.
  Równoległe operacje są odrzucane (`busy`).
- **Logika bez DOM:** `src/ui/hub/workshopState.ts` (`unlockRows`, `groupRows`, `equipmentState`, `toggleSelection`, `nextLoadout`, `nextModuleLoadout`,
  `previewTarget`); nazwy broni, mocy i modułów z definicji (`name`), nazwy ostrzy i slotów z
  `src/data/ui/workshop.pl.json` (ostrza nie mają pola `name`; sloty: „Drugi slot broni”, „Trzeci slot broni”, „Drugi slot mocy”). Styl: `workshopPanel.css`.
- Testy: `tests/unit/workshopPanel.test.ts` (jsdom + czyste funkcje).

### Panele stacji

Kontrakt: `src/ui/hub/hubPanel.ts` (`HubPanelContext { manager, missionSave?, save, navigate, close }`, `HubPanel { root, refresh,
dispose }`, `HubPanelFactory`). `HubScene` (`src/scenes/hub.ts`) przy `init` wczytuje meta (`loadMetaManager(store,
bus)`; `store` z opcji `metaStore`, domyślnie IndexedDB) oraz zapis aktywnej misji kampanii (`store.loadMission`; błąd odczytu → `null` z ostrzeżeniem),
rejestruje komendy meta (`registerMetaCommands`, sprzątane w
`dispose`) i buduje `HtmlHubScreens` z rejestrem `Partial<Record<HubStationId, HubPanelFactory>>`:
`missions: createMissionsPanel`, `talents: createTalentsPanel`, `workshop: createWorkshopPanel` (opcja `panels`
podmienia rejestr). `show(station)` montuje panel w treści nakładki (pod tytułem, nad „Zamknij”; nakładka jest wtedy
szersza, klasa `hub-screen--panel`), a `hide()`, kolejne `show()` i `dispose()` wołają `panel.dispose()`. Kontekst:
`save` = `saveMetaManager(store, manager)`, `navigate` doklejający `debug=1` z URL sceny, `close` zamyka nakładkę
(wznawia ruch). Po zdarzeniach meta (`meta_rewards`, `level_up`, `talents_changed`, `unlock_purchased`, `loadout_changed`, `threat_selected`)
scena woła `screens.refresh()` → `panel.refresh()`.

Po wejściu do kryjówki, jeśli `meta.state.campaign.pendingDebrief` wskazuje znaną misję kampanii (i scena tworzy własne nakładki), pokazuje się odprawa
powrotna (`showDebrief`, `src/ui/missionUi.ts`; teksty `missionDialogue.pl.json`: „Powrót na Kamienną”, „Wróć do kryjówki”); jej zamknięcie czyści
`pendingDebrief` (`clearDebrief`) i zapisuje meta.

### Tablica misji

`src/ui/hub/missionsPanel.ts` (+ `missionsPanel.css`), `createMissionsPanel`; teksty `src/data/ui/missions.pl.json`
(sekcja `missions`), `missionDialogue.pl.json` i `modes.pl.json`. Kampania i tryby: [missions.md](missions.md), [modes.md](modes.md).

- Tablica zaczyna od dostępnej misji fabularnej o najwyższym `number` (wlicza ukończone). „Fabuła” wraca do tej pozycji. Odświeżenie stanu, w tym odczyt rekordów, zachowuje wybraną kartę. W karuzeli po fabule są przyjęte zlecenia, zwykły run i tryby. Pasek nad kartą daje też skróty do runu i trybów. Zapis misji dodaje „Kontynuuj misję · <tytuł>” → `?scene=mission&mission=<id>&continue=1`.
- Znacznik wybiera kartę, ponowne użycie dostępnego znacznika lub „Rozpocznij od odprawy” otwiera `MissionDialogue` z opcjonalnym przerywnikiem. Odprawa ukrywa poziomy, pokazuje pełny opis oraz „Rozpocznij misję”. „Wróć do tablicy” i Esc/B przywracają kartę, seed i fokus przycisku. Ukończoną misję fabularną można też uruchomić „Na czas”. Przycisk mieści rekord i medal.
- Zwykły run pozwala wybrać dzielnicę, w tym Bulwar po odblokowaniu. Run, tryby areny oraz Freeplay udostępniają skład drużyny. Freeplay i wyzwanie tygodnia pokazują warunek ukończenia kampanii albo rekord, a wyzwanie również mutatory, wyposażenie, cel i stan nagrody. Start Freeplay przekazuje skład oraz opcjonalny seed, start tygodnia prowadzi do `?scene=weekly`.
- Poziomy zagrożenia 0..ostatni z `threat.json` (0 Rutyna, 1 Podwyższona czujność, 2 Alarm, 3 Wzmocniony patrol, 4 Obława, 5 Stan wyjątkowy, 6 Blokada
  dzielnicy, 7 Pełna mobilizacja, 8 Nocna czystka, 9 Zero tolerancji, 10 Totalna blokada) jako przyciski „Poziom N · nazwa” pod nagłówkiem „Poziom zagrożenia”.
  Poziomy `<= threat.max` są aktywne, wyższe
  mają `aria-disabled="true"` i podpowiedź „Wygraj na poziomie N, aby odblokować” (N = poprzedni poziom); kliknięcie
  nic nie zmienia ani nie zapisuje. Poziom `max` (gdy `> 0`) ma znacznik „zalecany”. Wybór → `selectThreat` →
  `ctx.save()` → odświeżenie; błąd trafia do linii `role="status"` („Nie można zapisać wyboru.” gdy brak komunikatu).
- Opis wybranego poziomu: „Wrogowie +X% zdrowia, +Y% obrażeń, +Z% liczebności” (z `enemyHealth`, `enemyDamage`,
  `budgetMult − 1`; poziom bez modyfikatorów: „Bez modyfikatorów wrogów”), „Nagrody +N%” (`rewardMult − 1`; przy 1: „Nagrody bez premii”) i „+K NOX za
  zwycięstwo” (`victoryData`, tylko gdy `> 0`).
- Pole opcjonalnego seeda („Seed (opcjonalnie)”, placeholder „losowy”) i przycisk startu → `navigate('?' + params)`, gdzie `loadout=meta`,
  `scene` = `mission` (wybrana misja ma `level`) albo `run`, `seed` = wpisany albo losowy (zwykły run z pustym polem dostaje też `randomSeed=1`),
  `mission=<id>` dla misji, `mode=<id>` dla trybu; host dokleja `debug=1`. Losowy seed to 4 liczby hex z `crypto.getRandomValues` połączone `-`
  (to UI, nie symulacja). Run czyta wybrany poziom z meta (`RunScene`, `loadout=meta`).
- Testy: `tests/unit/missionsPanel.test.ts`; e2e: `hub.spec.ts` (`meta threat 2` → wybór → run z `threatLevel` 2).

### Pasek meta

`src/ui/hub/metaBar.ts` (+ `metaBar.css`), `createMetaBar(manager, bus)`: stała belka w lewym górnym rogu ekranu kryjówki (`.meta-bar`,
`position: fixed; top: 26px; left: 32px` — `108px` przy `data-debug="true"`, żeby ominąć panel debug; `pointer-events: none`, `z-index 101`, nad nakładką stacji):
blok tożsamości („Poziom L” `600 32px` w cyanie `#00e5ff`, pasek doświadczenia 4 px z podpisem „xp / następny XP” albo „MAX”
i pełnym paskiem na limicie poziomu), „NOX” (ikona monety `icon_nox.svg`) i
„Punkty talentów: N” (szare, wyróżnione bursztynem `#ffcf77` z pulsowaniem krycia, gdy `> 0`; pulsowanie wyłączone przy `prefers-reduced-motion`).
Bloki są lekko obrócone w perspektywie (`rotateY(10deg)`). Odświeża się po zdarzeniach `meta_rewards`, `level_up`, `talents_changed`,
`unlock_purchased`, `loadout_changed`, `threat_selected` oraz po każdej komendzie meta (te nie zawsze emitują zdarzenia). Scena tworzy pasek, gdy sama
tworzy nakładki (opcja `metaBar` pozwala to zmienić). Teksty: `missions.pl.json`, sekcja `bar` (`label`, `level`, `xp`, `xpMax`, `data`,
`freePoints`), nadpis z `hud.pl.json` (`microOperator`). Testy: `tests/unit/metaBar.test.ts`.

Waluty i punkty mają `tabindex="0"` oraz `aria-describedby` wskazujące własny
dymek (`role="tooltip"`). Hover lub focus pokazuje objaśnienie z pól
`dataHelp`, `coresHelp`, `freePointsHelp`; obszary tych elementów przyjmują
kursor także nad otwartą stacją. Dymki mają ciemne tło, bursztynową obwódkę
i tekst w ciepłej bieli. Przy pierwszym wejściu po runie z Danymi lub Rdzeniami
w `lastRuns[].rewards` pasek pokazuje oba objaśnienia przez 6000 ms (stała UI).
Flaga `neoryder.ui.currencyHint` w localStorage zapobiega powtórzeniu;
przy niedostępnym storage działa flaga sesji. `dispose()` usuwa timer.

## Reakcje na powrót

Mieszkańcy korzystają z istniejących tekstów `reactions.firstVisit`, `victory`
i `death` w `src/data/hub/npcs.pl.json`. Listy są opcjonalne, ale obecna lista
musi zawierać co najmniej jedną niepustą kwestię. Zwykłe `lines` nie zmieniają się.

Przy wejściu czysta funkcja `hubArrivalContext(meta, greeted)` ustala kontekst:
`stats.runs === 0` daje `firstVisit` z kluczem `first-visit`, inaczej
`lastRuns[0]` daje wynik `victory`/`death` i klucz `runId`. Brak rekordu lub
już przywitany klucz wyłącza reakcje w tej wizycie. Pamięć jest wstrzykiwana przez
`HubSceneOptions.greetings` (`last()`, `mark(key)`); domyślny adapter UI używa localStorage
`neoryder.hub.greeted`, z odczytem i zapisem w try/catch. Brak dostępu do pamięci
nie blokuje sceny: w bieżącej wizycie powitanie występuje najwyżej raz.

Po `hub.arrivalDelayS` (2,5 s, edytowalne w lil-gui) NPC, który ma reakcję dla bieżącego kontekstu i leży najbliżej pozycji startowej gracza
(odległość 3D od `playerSpawn`; w danych: Szron), wypowiada losową kwestię przez istniejące napisy rozmów. Reakcje mają: Mira, Wolan, Szron, Bajt, Tomasz
(firstVisit 2, victory 3, death 3 kwestie) oraz Hela, Zofia, Rudy, Witek, Ola (1 / 2 / 2).
`HubArrival` wybiera tekst deterministycznie (`Rng`, seed `${key}:${npcId}`),
a `HubChatter.say` emituje `hub_chatter_line` z `conversation: 'arrival'`,
pomijając promień rozmów. Po wyświetleniu scena zapisuje klucz powitania. Użycie jukeboxa, miski lub radia przed upływem opóźnienia anuluje powitanie
(rekwizyt ma pierwszeństwo).
Pauza i otwarta stacja zatrzymują odliczanie; aktywna rozmowa E odracza powitanie
do końca dymka. Powitanie korzysta z istniejącego czasu napisów i może być przerwane
przez E lub otwarcie stacji.

Pierwsza rozmowa E z każdym NPC posiadającym reakcję dla kontekstu pokazuje tę
reakcję. U witającego NPC wybór pomija tekst powitania, jeżeli lista zawiera
więcej niż jedną różną kwestię (także gdy gracz zagada przed powitaniem).
Następne rozmowy idą przez zwykłe `lines`, od pierwszej kwestii, w dotychczasowej
pętli. Zapisanie powitania nie usuwa kontekstu trwającej wizyty.

Ręczna próba w 30 s: `?scene=hub&debug=1`, komenda `hub arrive victory`, odczekaj
około 2,5 s i sprawdź napis. `window.__neoryder.query('hubArrival')` zwraca
`{ kind, key, greetedNpc, reacted, pending }` albo `null`. Podejdź do witającego NPC
lub użyj `hub talk <greetedNpc>`: pierwsza kwestia jest inną reakcją, druga zwykłym
tekstem. Powtórz z `hub arrive death` i `hub arrive firstVisit`; komenda czyści
stan reakcji i ponownie planuje powitanie (klucz `debug:<kind>`).

Testy: `hubArrival.test.ts`, `hubGreetings.test.ts`, rozszerzone `hubScene.test.ts`,
`hubNpcs.test.ts` i `hubChatter.test.ts` (kontekst, opóźnienie, odległość, losowanie,
rozmowy E, pamięć między wizytami i brak localStorage).

## Kryjówka po misjach (S2-03, S7-01)

Kryjówka zmienia się po ukończeniu misji dema (`meta.state.campaign.completed`). Wszystkie pola są
opcjonalne, a `missionId` musi istnieć w `src/data/missions/` (sprawdza `assertCampaignMissions` przy
starcie sceny oraz test `hubCampaign.test.ts`). Logika w `src/world/hubCampaign.ts`.

**Teksty (`npcs.pl.json`):**

- `reactions.afterMission: { <missionId>: [kwestie] }` — przy powrocie z tej misji (kontekst `victory` z
  `missionId`, ustalany z `campaign.pendingDebrief`, gdy misja jest ukończona) NPC używa tych kwestii zamiast
  ogólnego `victory`. Pozostali NPC zostają przy `victory`. NPC z samym `afterMission` (bez `victory`) też dostaje
  reakcję, ale tylko po tej misji.
- `campaignLines: [{ after, lines }]` — po ukończeniu `after` kwestie na stałe dołączają do `lines` NPC.
- `conversations[].after` / `until` — rozmowa pojawia się po ukończeniu `after` i znika po ukończeniu `until`.

**Otoczenie i NPC (`hideout.json`):** `panels[]`, `neonTexts[]` i `decor[]` przyjmują `after` / `until`
(widoczne po `after`, do `until`); NPC przyjmuje `campaignPositions: [{ after, position, rotationDeg? }]`
(ostatni pasujący wariant wygrywa, brak `rotationDeg` zostawia bazowy kierunek). Filtr stosuje
`applyHubCampaign` jednorazowo przy starcie sceny; układ po filtrze przechodzi tę samą walidację.

Zmiany dema: po M01 zielony napis „NIECKA: MASZTY CISZA” przy stanowisku Bajta; po M03 skrzynie z
odzyskanego ładunku przy północnej ścianie hali; po M06 duży świecący X (`cross: true` w `neonTexts`, ciepła biel) na mapie tablicy misji i Szron
przy tablicy. Treść: 6 reakcji M01, 4 M03, 6 M06 oraz trwałe kwestie i trzy nowe rozmowy.

**Debug:** `hub campaign <missionId...|clear>` ustawia ukończone misje przez parametr `?campaign=` i
przeładowuje scenę (bez zapisu do IndexedDB, zapis meta nietknięty; parametr działa tylko z konsolą debug).
`hub arrive mission <missionId>` odtwarza powrót z tej misji (reakcje `afterMission`).
Próba w 30 s: `?scene=hub&debug=1`, `hub campaign m01-maszty m03-list-przewozowy m06-odlewnia`, potem
`hub arrive mission m06-odlewnia` i `hub talk szron`.

## Siadanie

Rekwizyt `seat` ma dodatkowe pole `sit: { position, yawDeg }` (wymagane dla `seat`, niedozwolone dla
pozostałych rodzajów): `position` to punkt oka gracza po usiądnięciu (ok. 1,15 m nad podłogą), `yawDeg` kierunek
patrzenia (0 = −Z, jak w `hub tp`). Etykiety „Usiądź” i „Wstań” są w `props.pl.json` (`labels.seat`, `labels.stand`).
Siedziska gracza wymienia tabela w sekcji „Rekwizyty”; wszystkie leżą poza miejscami NPC.

E na siedzisku siada: kamera płynnie (`hub.sitBlendS`, 0,4 s) przechodzi do `sit.position`, a obrót ciągnie się
do `yawDeg`. Potem mysz obraca widok w zakresie ±`hub.sitYawLimitDeg` (100°) wokół `yawDeg`, pitch jak zwykle.
Ciało gracza stoi w miejscu (kontroler jest krokowany z pustym wejściem poza ruchem myszy), więc WASD (które dodatkowo wstaje), skok i dash
są ignorowane; przejście kamery używa krzywej smoothstep po `sitBlendS`, a obrót do `yawDeg` — wygładzenia wykładniczego o stałej `sitBlendS / 3`. Podpowiedź pokazuje klawisz E i „Wstań”. Ponowne E albo naciśnięcie klawisza ruchu (WASD) wstaje: kamera
wraca na pozycję przed siedziskiem. Otwarty plan stacji (M), stacja i dymek rozmowy blokują siadanie jak inne
interakcje (komenda `hub sit` również); `hub tp` i `reset` zdejmują siedzenie od razu. Siedzenie nie emituje
`hub_prop_used`. Stan: `query('hubSeat')`. Ręczna próba w 30 s: `hub tp -11.9 -21 0 -20`, `hub look seat_canteen_bench`,
E; albo `hub sit seat_bar_stool`, poruszaj myszą, `hub stand`.

Testy: `hubScene.test.ts` (siadanie, wstawanie E i WASD, ograniczenie yaw, blokady, komendy), `hubProps.test.ts`
(schemat `seat`, brak siedzisk na NPC), e2e `hub.spec.ts`.

## Znaczniki reakcji

Gdy kontekst przybycia (`HubArrival`) jest aktywny, NPC z jeszcze niewykorzystaną reakcją (pierwsza rozmowa E da
reakcję) mają nad głową mały znacznik: pionowy romb w ciepłej bieli (#fff1d6, jasność HDR dla bloomu), ok. 0,12 m,
lekko pulsujący w czasie klatki. Bryła: ośmiościan o szerokości `markerSizeM · markerWidthRatio` (0,12 × 0,45 m) i wysokości 0,12 m, mnożona przez
`1 + markerPulseAmp · sin(2π · markerPulseHz · t)` (amplituda 0,18, 0,8 Hz); krycie `min(1, 0,75 + (puls − 1) · 1,4)`; kolor `#fff1d6` × `markerGlow` 1,8 (bloom,
bez mgły i testu głębi). Wysokość: `markerHeightM` 2,25 m nad stopami NPC (w układzie NPC, więc razem ze `scale`), obniżona o `markerSeatedDropM` 0,5 m dla
siedzących i `markerLowDropM` 0,7 m dla póz `Crouch_Idle_Loop` i `Fixing_Kneeling`. Znacznik znika, gdy ten NPC jest
bieżącym rozmówcą (dymek E lub mówiący w podsłuchanej rozmowie), i po wykorzystaniu reakcji; bez kontekstu przybycia nie ma żadnych. Geometria i materiał są
współdzielone przez wszystkich NPC (`HubNpcs`), bez alokacji w klatce (`HubArrival.isPending(id)`). Liczby w
`hub.marker*` (`tuning.ts`, lil-gui). `query('hubArrival')` zawiera `pending: string[]` (id NPC ze znacznikiem).

Testy: `hubArrival.test.ts` (`pending`, `isPending`) i `hubScene.test.ts` (pending po wejściu z kontekstem, znika po
rozmowie, brak bez kontekstu). Ręcznie: `hub arrive victory` i rozejrzyj się po NPC.

## Dźwięk otoczenia i pociąg

`HubSoundscape` podpina do AudioSystem trzy grupy źródeł (`{ kind, position, radiusM, gain?, track? }`):
(1) wyciągane z układu przez `hubAmbienceSources` — `fire` przy każdym `fires[]`, `generator` przy każdym bloku z modelem `city_generator`, `drip` i
`steam` z `ambientFx[]` oraz `screens` (ekrany `panels` kind `screen` zgrupowane w skupiska o promieniu ≤ `audio.ambienceScreenClusterM` = 4 m od pierwszego
ekranu, źródło w środku skupiska); promień z `tuning.audio.ambienceProfiles[kind].radiusM`; (2) jawne wpisy `src/data/hub/ambience.json` z generatora
`tools/hub/kamienna/_ambience.mjs` (pozycje leżą w strefach z `zones`, pilnuje tego test): deszcz za bramą zachodnią i wyciąg w Kuźni, pogłos i woda
hali, `wind` i `rumble` w portalu E (gain 0 do przejazdu), gwar przy ognisku, targu i w barze, szafa grająca, kuchnia Heli, generatory serwerowni
i pomp, radio; (3) ruchome źródło `purr` kota.
Nowe skrzydła mogą dopisywać źródła do `ambience.json`. Źródła zasilane (`generator`, `screens`, `jukebox`, `radio`) cichną przy spadku napięcia.
**Przejazd pociągu w portalu E:** `HubSoundscape.startPortalTrain(durationS?)` uruchamia obwiednię sin² źródła `rumble` (szczyt `audio.portalTrainGain` 0,9,
domyślny czas `audio.portalTrainDefaultS` 7 s); ręcznie komenda `hub portaltrain`. Podpięte pod zdarzenie `hideout_train_light_started { durationS }` (subskrypcja w konstruktorze `HubSoundscape`, zdejmowana w `dispose`).
Szczegóły syntezy, głośności i limitów opisuje sekcja „Otoczenie” w audio.md.

`HubTrain` działa w stałym kroku: pierwszy przejazd po 25–40 s, kolejne co
70–140 s od początku poprzedniego, według `ctx.rng.fork('hub-train')`.
Przejazd trwa `trainDurationS` = 7 s i emituje `hub_train_passed { durationS }` na początku; w szczycie (po połowie czasu) lekki
`camera_shake` (`trainShakeIntensity` 0,16, `trainShakeS` 1,5 s, bez kierunku) respektowany przez FpsCamera (`screenShake`) i ciepłoszary pył `#b7ada0`:
`trainDustCount` = 60 sześciennych drobin (pula `trainDustMax` 96) półprzezroczystych (`trainDustOpacity` 0,55), bez konturu, w `trainDustClusters` = 4 skupiskach rozrzuconych w promieniu `trainDustRadiusM` 3 m od gracza
(rozrzut w skupisku 0,45 m), startujących tuż pod sufitem (najniższa dolna krawędź bloku nad graczem albo `playerSpawn.y + 4,4 m`, minus 0,08 m),
opadających z prędkością 0,3 m/s (przyspieszenie −0,8 m/s², dryf ±0,2 m/s), żyjących 3,6 s, rozmiar 0,035 m malejący do zera; znikają po dotknięciu
podłogi. Pył ma stałą pulę i interpolowany render (`InstancedMesh`), nie tworzy ciał Rapiera; parametry są w `hub.train*` i lil-gui. Dźwięk przejazdu:
`trainGain` 0,9, `trainLowHz` 38, `trainFilterHz` 130, `trainToneGain` 0,45 (szczegóły w audio.md).
Pauza zamraża harmonogram i wycisza audio; to samo dzieje się przy otwartej stacji (zegar stoi, więc
`HubScene` przekazuje `HubSoundscape.render(alpha, suspended)`, a audio dostaje `loop.paused || stacja otwarta`),
nawet bez pointer locka, np. po `hub open`. Po zamknięciu stacji dźwięk wraca.

Ręczna próba w 30 s: otwórz `?scene=hub&debug=1`, odblokuj audio kliknięciem,
w konsoli wykonaj `hub train`; po około 3,5 s sprawdź delikatny wstrząs i pył.
`window.__neoryder.query('hubAmbience')` zwraca aktywne źródła i ich gain.

## Żywa stacja

`HideoutAmbience` działa tylko w układzie `hideout`. Kotwice z `src/data/hub/hideoutAmbience.json`
umieszczają pył w portalu E, w Kuźni i pod dwiema lampami peronów. Para wznosi się znad garnków
Heli, a dym znad ogniska i beczki w barze. Trzy przecieki kończą się na wysokości
tafli kanału. `WaterSurface` odtwarza własne kręgi według zegara shadera.

Pierwszy i kolejne rozbłyski w portalu E przypadają w odstępach 40–70 s czasu
symulacji z `Rng`. Dwa reflektory na jednym quadzie zbliżają się w tunelu,
chwilowo wzmacniając istniejące światło przy semaforze. Początek przejazdu emituje
`hideout_train_light_started`. Trzy lampy peronów mają wzory `buzz`, `fail` i
`pulse` z `CityLights`, z uwzględnieniem ustawienia błysków.

W przebiegu koloru są maksymalnie trzy wywołania rysowania dla 64 drobin pyłu,
40 sprite’ów pary i 9 kropli oraz jedno dla nadjeżdżających reflektorów. Moduł
korzysta z istniejącego budżetu świateł punktowych. Strojenie jest w folderze
`hideoutAmbience` panelu lil-gui. Zwiększenie pojemności puli wymaga ponownego
wczytania sceny.

Ręczna próba w 30 s w `?scene=hub&debug=1`: wykonaj `hub tp 24 -7.6 -112`,
wykonaj `hub trainlight` i zamknij konsolę.
Sprawdź narastanie i zanik reflektorów, a spod kładki sprawdź ruch kropli do T2.

## Spadek napięcia

Co losowy czas (`hub.powerDipIntervalS`, domyślnie 240–480 s od początku poprzedniego;
pierwszy po `powerDipFirstS` 90–180 s, Rng `hub-power-dip`) prąd w kryjówce przygasa na
`powerDipDurationS` (2,5 s). Krzywa (`powerLevel`, `src/world/hubPowerDip.ts`): 3 szybkie
mrugnięcia do `powerDipBlinkLevel` (0,4; każde `powerDipBlinkS` 0,09 s przy przerwie `powerDipBlinkGapS` 0,07 s), liniowy spadek do `powerDipMinLevel`
(0,15) w `powerDipFallS` 0,25 s, ok. 1,26 s ciemności, powrót w `powerDipRiseS` 0,25 s z jednym dodatkowym mrugnięciem po przerwie
`powerDipReturnGapS` 0,1 s. Przy wyłączonym ustawieniu „Błyski ekranu” zamiast
mrugnięć jest łagodny spadek i powrót bez skoków (`powerDipSoftFallS/RiseS`).

Gasną światła punktowe i plamy, lampy, napisy, neony (`neon_*`, `light_white`) i ekrany
(globalny mnożnik `setPowerLevel`, mnożony z migotaniem). Ogień w beczkach i płomienie nie
gasną. Generator, ekrany, jukebox i radio w audio otoczenia cichną proporcjonalnie do poziomu.
Światła kluczowe sceny (ambient, kierunkowe) nie są zmieniane, więc przy minimum ogólna
jasność hali spada tylko o część pochodzącą ze świateł punktowych i emisji.

Po powrocie prądu najbliższy graczowi mieszkaniec z wpisem w `src/data/hub/events.pl.json`
(promień `powerDipCommentRadiusM`, 14 m) mówi losową kwestię przez `HubChatter.say`
(`conversation: 'powerDip'`), o ile nie trwa dymek, rozmowa podsłuchana ani otwarta
stacja/plan. Zdarzenie `hub_power_dip { durationS }` jest emitowane na początku.

Debug: `hub dip` wymusza spadek, `query('hubPower')` → `{ level, active, nextInS }`.

## Pory stacji

Stacja ma trzy pory: `evening`, `night`, `dawn` (`src/world/hubShift.ts`, dane `src/data/hub/shifts.json` z `_shifts.mjs`, napisy
`shifts.pl.json`). Pora zmienia się po powrocie z misji i po drzemce na wolnej pryczy (`bunk_free` na antresoli, `dorm_free` w sypialni,
`kind: 'bed'`): ekran gaśnie na `napFadeS`, a scena wczytuje się o następnej porze i gracz wstaje przy tej samej pryczy (pole `wake`
rekwizytu, adres `?wake=<id>`). `applyHubShift` działa po `applyHubCampaign` i zmienia: jasność lamp według
barwy, wygaszone lampy (razem z modelem klosza i świetlówki), światło ogólne i smugi, głośność źródeł otoczenia, tablicę odjazdów
oraz miejsca, trasy, sen (`asleep`, `lying`) i kwestie mieszkańców. Nocą leżący mają koc (`hubBlanket.ts`) i nie noszą elementu
`garb`, który by go przebijał. O świcie Tomasz uczy Olę i Stasia w szkole na wschodnim końcu peronu 2 (`_corners.mjs`,
rozmowa `dawn_lesson`). Debug: `?shift=night`. Testy: `hubShift.test.ts`, e2e `hubShift.spec.ts`.

## Ślady mieszkańców

Rekwizyty `kind: 'look'` (`LOOKS` w `_life.mjs`, teksty `src/data/hub/looks.pl.json`, logika `src/world/hubLooks.ts`) pokazują
w dymku kolejne kwestie o przedmiocie: kłódki na siatce, kartka w szklarni, zawartość kasy. Kwestie pory idą przed stałymi,
a wpis `campaign` zastępuje stałe po danej misji. Nie widać ich na planie stacji.

## Zabawki

Bilard, papierowe łódki, gitara i noże (`src/scenes/hubToys.ts`, widoki `hubToysView.ts` i `hubKnivesView.ts`; liczby `billiard*`,
`boat*`, `guitar*`, `knife*`,
`toy*` w `tuning.hub`). Dźwięki idą zdarzeniem `hub_toy { kind, point }`, a mieszkańcy w promieniu `toyCommentRadiusM` komentują
z szansą `toyCommentChance` (`billiardPot`, `billiardFoul`, `billiardClear`, `boat`, `guitar` w `events.pl.json`).

- **Bilard** (`src/world/hubBilliard.ts`): romb z dziewięciu bil i biała, prawdziwe zderzenia, bandy i sześć łuz. Celuje się wzrokiem:
  linia kończy się na pierwszej bili albo na bandzie, E uderza. Uderzyć można dopiero, gdy wszystko stoi. Biała w łuzie wraca na pole
  startowe; po wbiciu wszystkich stół ustawia się od nowa po `billiardRerackS`. Symulacja jest płaska, bez ciał Rapiera.
- **Łódki** (`src/world/hubBoats.ts`): E przy skrzynce na P1 puszcza łódkę ze świeczką. Zsuwa się na wodę, prąd niesie ją na wschód i gaśnie
  w tunelu. Co `boatStrayS` przypływa cudza spod pomostu przy bramie. Najwyżej `boatMax` naraz; płomień to poświata bez światła punktowego.
- **Gitara**: E na scenie baru gra jeden z sześciu akordów.
- **Noże w filar** (`src/world/hubKnives.ts`, wschodni filar P1 przy poligonie): pięć rzutów w serii, pola za 10, 8, 5, 2 i 1. Celuje się
  wzrokiem, ale dłoń drży (`knifeSwayM`), więc liczy się chwila rzutu; pierścień na tarczy pokazuje, gdzie nóż poleci. Rzuca się zza linii
  na podłodze (`knifeLineM`); bliżej pojawia się tylko napis z farby. Wynik serii i rekord gracza trafiają na kredową tablicę między wyniki
  mieszkańców (`knives` w `props.pl.json`). Rekord zapisuje `MetaManager.setHubRecord('knives', …)` w `MetaState.hubRecords`.
  Komentarze: `knifeBull`, `knifeMiss`, `knifeRecord`, `knifeGood`, `knifePoor`. Miejsce: `hub tp 23.7 -6.9 90 -3`.

## Wielka latarnia

Latarnia dworcowa z mozaiki rośnie w Kuźni razem z kampanią (`lantern` w `tools/hub/kamienna/_campaign.mjs`, modele
`tools/blender/sets/kz_lantern.py`): na starcie goły kosz na suwnicy, po M3 misa z zaworem, po M6 dach, po M10 trzy szyby, po M13 komplet,
po M15 blacha w miejscu wybitej szyby, po M17 się pali, a po M20 wisi nad kanałem za bramą. Każdy etap ma kwestie w `look_lantern`,
a Bruno, Teo, Rudy, Staś, Mira i Irena mówią o niej w `campaignLines`. Światła `after`/`until` podmieniają istniejące, więc na żadnym
etapie nie ma ich więcej niż 60. Audyt map pomija powtórzenia elementów, z których jeden znika po misji odsłaniającej drugi.

## Miejsce Kuriera i galerie Kuźni

Przy zachodniej bramie stoi `kz_kurier_nook`: płaszcz, torba, ławka (`seat_nook`) i półka z kartką Szrona. Półka zaczyna pusta; po misjach
M2, M5, M8, M11, M14, M17 i M20 przybywa na niej rzecz od mieszkańca (`GIFTS` w `_campaign.mjs`, modele `kz_gift_*`), a ślad `look_nook`
dostaje nowe kwestie. Na galeriach nad stanowiskami stoją kantorek Miry z oświetlonym oknem, skuter kuriera, regał z dronami i zapasy
(`galleries` w `_forge.mjs`); gracz tam nie wchodzi.

## Gospodarze filarów

Sześć filarów nawy ma własną zabudowę (`PIER_HOSTS` w `_hall.mjs`, modele `kz_pier_*`): słup ogłoszeń, czytelnia z ławką (`seat_reading`),
ogródek z puszek, miarka wzrostu, punkt ładowania i umywalnia. Kolidery są w układzie modelu, przód +Z zwrócony do peronu. Zabudowa nie
może wchodzić w pas 1 m od tras mieszkańców. Ślady `look_notices`, `look_charge` i `look_growth` zmieniają się z kampanią.

## Linie i napisy na posadzce

Kolorowe linie malowane pędzlem prowadzą z Kuźni do pomieszczeń (`ROUTES` w `_grime.mjs`): bursztyn do baru, błękit na poligon, zieleń
do radia, biel do pomp, fiolet z powrotem do Kuźni. Przy odgałęzieniach leżą nazwy, a na peronie 2 napis „NIE BIEGAĆ / STASIU.”.
Wszystko to pasy jednego atlasu `decals/kz_floor_paint.webp` (`textureBand`), rysowanego przez `tools/textures/hideoutPaint.py`.

## Kronika Kamiennej

Zeszyt w kratkę na pulpicie w wagonie „zero” (`kind: "chronicle"`, dane `src/data/hub/chronicle.pl.json` i tłumaczenie, schemat
i filtr `src/world/hubChronicle.ts`, okno `src/ui/chronicle/`). Po każdej misji przybywa kartka, czasem też dopisek na marginesie
starszej. Do M14 pisze Tomasz, potem Wiesia, Bajt, Iga, Mira i Ida; każda ręka ma własny krój i atrament, każda kartka szkic
(`sketches.ts`). Ostatnia strona po M20 jest pusta, dla Kuriera.

`chroniclePages(entries, completed)` zwraca kartki i dopiski znane na danym etapie, `chronicleSize` ich liczbę. Rekord
`hubRecords.chronicle` pamięta, ile już przeczytano; gdy przybyło, podpowiedź zmienia się na „nowy wpis”. Księga otwiera się na ostatniej
rozkładówce, strzałki i A/D przewracają kartki, Esc odkłada. Okno należy do listy `ownsInterface` w `main.ts` (inaczej Esc otwiera pauzę).
Komenda `hub chronicle`, test `hubChronicle.test.ts`.

## Wagon „zero”

Zabytkowy tramwaj wisi na linach nad kanałem (`tools/hub/kamienna/_tram.mjs`, modele `kz_tram.py`). Wchodzi się z kładki przez
przerwę w barierce (`TRAM_GAP`) i mostek. Podłoga jest na wysokości antresoli. W środku: pulpit z Kroniką (`chronicle`), ława
(`seat_tram`), gablota pamiątek (`look_relics`) i kukła motorniczego (`look_zero`).

## Teatrzyk na korbę

Rekwizyt `kind: 'puppets'` na antresoli. E wrzuca guzik i uruchamia sztukę; repertuar zależy od postępu (`puppets.pl.json`,
`currentPlay`: ostatnia sztuka, której misja jest ukończona). `HubPuppets` (symulacja) podaje pozy i kwestie, `HubPuppetsView`
rusza lalkami `kz_puppet_*`. W czasie sztuki podpowiedź znika, a rozmowy w pobliżu milkną. Na końcu ktoś z widowni komentuje
(`events.pl.json`, `puppetsEnd`). Odejście od sceny przerywa sztukę. Liczby: `tuning.hub.puppet*`.

## Wagon Tea i „Ostatni kurs”

Pierwszy skład przy peronie 2 ma wnętrze (`_home.mjs`, modele `kz_home.py`): boks z warcabami, kuchnia, piecyk, koja, regał rzeczy
znalezionych (`look_lost`) i makieta stacji (`look_diorama`, `kz_diorama.py`), po której stale krąży kolejka. Nocą Teo śpi przy pulpicie.
Rekwizyt `kind: 'ride'` to nastawnik. E uruchamia udawany kurs: `HubRide` (czysta symulacja) liczy prędkość, drogę i trzy odcinki
z hamowaniem, a `HubRideView` stawia za oknami czarny tunel z lampami i kablami. Skład i gracz stoją. Tunel sięga tylko pół metra poza
wagon. Głośnik zapowiada odjazd, dwa przystanki i końcową (`ride.pl.json`): przystanek z `after` otwiera ukończona misja, najnowszy
otwarty jest zawsze, drugi losuje `planRide`. Wyjście z wagonu przerywa kurs. Po powrocie ktoś komentuje (`events.pl.json`,
`rideEnd`). Liczby: `tuning.hub.ride*`, `dioramaSpeedMS`. W M15 wagon jest zamknięty: `buildM15.mjs` wstawia pełną bryłę i `kz_wagon`.

## Serwerownia i automat „Nit w rurze”

`server()` w `_rooms.mjs`, modele `kz_net.py`: podłoga techniczna, krosownica, chłodzenie wodą z kanału, szafa w naprawie, lodówka w szafie
serwerowej, kąt odpoczynku i szczur Nit (`look_rat`, `look_fridge`). Automat to rekwizyt `kind: 'arcade'` z polem `sit`: E ustawia oko przed
ekranem i blokuje głowę, skok zaczyna bieg, przód i tył zmieniają tor, E odchodzi. `HubArcade` to czysta symulacja: szczur biegnie sam,
kolumna przeszkód zostawia wolny tor najwyżej jeden od poprzedniego, kask przyjmuje jedno uderzenie, tempo rośnie z drogą.
`HubArcadeView` rysuje płótno 320×240 na tafli modelu `kz_net_arcade`; z daleka stoi. Napisy i tablica: `arcade.pl.json`, rekord:
`hubRecords.arcade`, komentarze: `arcadeOver` i `arcadeRecord` w `events.pl.json`, liczby: `tuning.hub.arcade*`.

## Śluza, poligon i tor pamięci

U wylotu śluzy stoją trzy dawne bramki biletowe (`kz_entry_pedestal`, `kz_entry_rotor`, brama `kz_entry_gantry`, modele `kz_entry.py`).
Nikogo nie zatrzymują: `HubTurnstiles` wykrywa przejście obok słupka, obraca jego trójnóg o jeden ząb i liczy przejścia od wejścia.
Miejsca bramek bierze z dekoracji układu. `HubTurnstilesView` rysuje tablicę „wyszło / wróciło / przejść dziś”: stan początkowy i dopiski
za odzyskanych są w `props.pl.json` (`turnstiles`), wyprawy Kuriera w `meta.stats.runs`. Różnica 43 to liczba zaginionych i gwoździ
w torze pamięci. Liczby: `tuning.hub.turnstile*`. Obok pulpit wartownika z księgą (`look_ledger`) i wieszak (`look_capes`).

Poligon: mata, siłownia ze złomu, szyna z celami i tablica wyników (`look_scores`).

Sala zaginionych: tor pamięci w posadzce (`kz_memo.py`, `look_spikes`). Po M13 trzynaście gwoździ zastępują niezapominajki
(`kz_memo_track_back`).

## Niebo Kamiennej

Pod sklepieniem nawy wisi niebo z żarówek: trzy gwiazdozbiory (Błyskawica M1–M6, Tramwaj M7–M14, Dom M15–M20) z `stars.json`. Jedna misja
kampanii to jedna żarówka; przewód między dwiema zapala się, gdy świecą obie. `hubStars.ts` liczy położenie i stan, `HubStarsView` rysuje
żarówki, przewody i drobne światełka (InstancedMesh, przygasają razem z zasilaniem). Najnowsza żarówka jest większa i pulsuje.
Pod niebem, na peronie 2, stoi leżak z lunetą i mapą (`kz_star_spot`, `seat_stars`, `look_stars`). `sit.pitchDeg` w rekwizycie podnosi wzrok
przy siadaniu, potem głowa jest wolna. Kto poleży `starsCommentS` sekund, temu ktoś w pobliżu odpowie (`events.pl.json`, `stars`).
Liczby: `tuning.hub.star*`. Podobnie po przejściu przez bramkę (`gate`, szansa `gateCommentChance`).

## Wydajność rysowania

- Stałe grupy (`static-world`, `static-rooms`) po scaleniu przechodzą przez `freezeStatic`: puste węzły znikają, macierze są policzone
  raz. Nie wolno do nich nic dokładać ani w nich ruszać po inicjalizacji.
- `HubRoomView` wycina kadr obrysem drzwi: wnętrze i jego mieszkańcy rysują się tylko wtedy, gdy mieszczą się w ostrosłupie z oka przez drzwi.
- Mieszkaniec dalej niż `npcDetailM` to jedna siatka (`mergeFarBody`): strój, peleryna, głowa i rekwizyty na wspólnym szkielecie.
  Poza kadrem nie liczy macierzy kości.
- `StylePipeline` liczy macierze sceny raz na klatkę, w przebiegu koloru.

## Posadzki sal

Każda sala ma własną podłogę: Kuźnia drewnianą kostkę zajezdni (`kz_forge_floor`), bar jodełkę z ław wagonów (`kz_bar_floor`), lecznica mozaikę (`kz_clinic_floor`), pompy blachę ryflowaną
(`kz_pump_floor`), sala zaginionych kostkę w wachlarze (`kz_memorial_floor`). Tekstury liczy `tools/textures/hideoutTiles.py`. Materiał gry
rozjaśnia cienie (0,5 + 0,9 × tekstura), więc ciemne posadzki mają w generatorze podbity kontrast.

## Lecznica

Sala na południe od peronu 2 (`_clinic.mjs`, `CLINIC`, modele `kz_clinic.py`), wejście między straganem Tadka a kasą. Zofia krąży
między stołem, szafą, pryczami i biurkiem; nocą rzuca do tarczy, o świcie śpi przy biurku. Prycze zmieniają się z kampanią
(`_campaign.mjs`): Ida leży na środkowej od M4 do M8, po M13 zajęte są wszystkie. Ślady: `look_xray`, `look_limbs`, `look_leeches`
i `look_card`. Karta Kuriera czyta licznik wypraw z zapisu: `deaths` w `looks.pl.json` to progi powrotów na noszach, a `{runs}`,
`{victories}` i `{deaths}` w tekście zastępują liczby z `meta.stats`.

## Wieczorny koncert

Każda pora ma jedno wydarzenie: wieczór koncert, noc drezynę, świt łódź. Wieczorem Jarek siedzi na krześle na scenie baru z gitarą
`kz_acoustic`, Ewa na sofie, a miejsce obok niej jest dla gracza (`seat_canteen_bench`). `HubConcert` (`src/world/hubConcert.ts`) zaczyna
piosenkę, gdy minie przerwa i gracz jest bliżej niż `concertHeardM` od sceny; potem robi przerwę `concertGapS`. Początek i koniec dostają
komentarze `concertStart` i `concertEnd`, koniec także oklaski. Szafa grająca milknie, dopóki gracz słyszy koncert.

Piosenka to nagranie `loop_concert.mp3` (ElevenLabs Music) grane jako źródło przestrzenne `concert` raz od początku; kto wejdzie w połowie,
słyszy ją od właściwego miejsca. `src/data/audio/concert.json` podaje tempo, chwilę pierwszego uderzenia i czas trwania dla sceny i rąk.
Ręce prowadzi `HubMusician` (`src/scenes/hubMusician.ts`): dwuczłonowe IK po mikserze, prawa dłoń bije w rytm, lewa zmienia chwyt co takt.
Ustawienie gitary: `tuning.hub.concertGuitar`. Komenda `hub concert`.

## Drobne sprawy

Dwanaście wątków mieszkańców wewnątrz stacji: rozmowa → przedmiot albo druga osoba → rozmowa → trwały ślad. Nie dają nagród w walutach;
nagrodą jest zmiana na stacji i nowe kwestie. Teksty: `src/data/hub/favors.pl.json` (+EN), miejsca: `favors` w układzie
(`tools/hub/kamienna/_favors.mjs`), logika: `src/world/hubFavors.ts`, widok: `src/scenes/hubFavorsView.ts`, karta: `src/ui/hubFavors.ts`.

- **Krok** ma mieszkańca (`npc`) albo punkt (`spot` z `label` i `name`). Kwestie kroku idą po kolei, a zamyka go ostatnia. Każdy krok poza
  ostatnim ma `note`, czyli podpowiedź, co dalej.
- **Propozycje**: naraz najwyżej `tuning.hub.favorMaxOpen` spraw, w kolejności z danych, i tylko gdy wszystkie potrzebne osoby są na
  stacji. Zaczęte nie znikają. `after` / `until` to misje kampanii, `requires` to liczba innych załatwionych spraw (zeszyt Wiesi).
  Śpiący nie zamyka kroku; notatka mówi wtedy „Teraz śpi”.
  O skończonej misji (`afterMission`) opowie po zagadnięciu nawet śpiący; ogólnych powitań nie wygłasza.
- **Kolejność w rozmowie**: reakcja na powrót, zlecenie poboczne, sprawa, zwykła kwestia. Znacznik nad głową ma też mieszkaniec, na którym
  sprawa stoi.
- **Ślady** (`traces`): model pojawia się po całej sprawie albo po kroku `step`; z polem `focus` da się go obejrzeć (E). Opaska wisi na
  worku (`attach: 'bag'`) i kołysze się z nim. Płyta odblokowuje czwarty utwór szafy (`jukebox.bonus`), a dzwonek przy bramie dzwoni.
- **Pamięć**: po załatwieniu sprawa działa w `campaignLines` jak misja o identyfikatorze `sprawa-<id>`; nowe kwestie padają od następnej wizyty.
- **Zapis**: `MetaState.hubFavors` (liczba zamkniętych kroków) przez `MetaManager.setHubFavor`.
- **Plan stacji**: lista zaczętych spraw w lewym górnym rogu i numerowane zielone znaczniki, dokąd iść (`HubMap.setFavors`).
- **Debug**: `hub favor <id> <krok>`, parametr `?favors=all` albo `?favors=buty:2,zab:3` (bez zapisu), `query('hubFavors')`.
  Przejście wszystkich spraw ze zrzutami: `artifacts/maps/hideout/favors.mjs`. Testy: `hubFavors.test.ts`, e2e `hubFavors.spec.ts`.

## Zdarzenia

Poza spadkiem napięcia: przejazd pociągu nad stacją przygasza lampy (`trainLampLevel`, `trainLampDip`, `trainLampHz`) i ma komentarze
`trainPass`; nocą po torze północnym wytacza się drezyna bez załogi (`hubNightTrain.ts`, komenda `hub nighttrain`, komentarze
`nightTrain`).

**Poranna łódź** (`src/world/hubFerry.ts`, widok `src/scenes/hubFerryView.ts`, modele `kz_ferry.py`): raz na poranek z tunelu wypływa
„Spóźniona”, dobija do peronu 1 (x 16), a żurawik Igi przenosi trzy skrzynki na krawędź. Położenie łodzi, kleszczy i skrzynek to czysta
funkcja wieku kursu (`pose`). Rozładowane skrzynki zostają i dostają kolizję (`FERRY_STACK`), dopiero gdy gracz zejdzie z ich miejsca.
Ramię żurawika stoi zaparkowane o każdej porze. Liczby `ferry*` w `tuning.hub`, zdarzenie `hub_ferry`, komentarze `ferry`
w `events.pl.json`, komenda `hub ferry`, test `hubFerry.test.ts`.

## Ruch i tłum

Kamienna Dolna (`docs/maps/hideout.md`) pokazuje, ilu ludzi ma ruch. Rządzi tym jedna liczba, **stan osobowy**
(`movementHeadcount` w `src/world/hubMovement.ts`): 60 na początku, +4 za poziom gracza, +12 za poziom kryjówki, +5 za misję kampanii,
razem 60…384. Wagi i progi pięciu etapów są w `src/data/hub/movement.json`. To nie jest druga progresja: nic się nie kupuje ani nie zbiera.

- **Od liczby zależą:** wpisy tłumu (`from` w `src/data/hub/crowd.json`), kawałki nakładki z warunkiem `when.strength`
  (`expansion.json`, źródło `DOLNA_STAGES` w `_dolna.mjs`), tablica „JEST NAS {people}”, głośność gwaru i musztry oraz kwestie `late`.
- **Kto wypełnia halę:** 12 osób z imieniem to zwykłe `npcs` z pełnymi kwestiami. Reszta to `HubCrowd` (`src/world/hubCrowd.ts`):
  czysta symulacja bez Three.js. Stojący mają miejsce i pozę, idący krążą po zamkniętych pętlach (`lanes`) z postojami, ładunkiem
  (`stop.cargo`), noszami dla dwojga i zniknięciem za kotarą (`stop.hidden`: wyjście na akcje, sala operacyjna).
- **Miejsca w oczekiwaniu:** `when.strengthBelow` działa odwrotnie niż `when.strength`: kawałek nakładki znika od tylu ludzi.
- **Ustępowanie (`src/world/hubGiveWay.ts`, `hubFreeFloor.ts`):** idący i luźno stojący odsuwają się graczowi z drogi, jeśli obok jest wolna
  podłoga, i trzymają odstęp `crowdKeepM`, więc nikt nie wchodzi w kamerę. Z miejsca bez luzu (wąskie schody) idący czeka, a po dłuższym
  postoju rusza dalej. Ustępują też zwykli przechodnie z `npcs`.
- **Ładunek:** tragarz stoi ze skrzynią w rękach, dopóki jej nie odstawi (`crowdCargoS`), a potem sięga do półki bez niej.
- **Mijanie:** idący staje przed graczem, mieszkańcem, poprzednikiem na trasie i kimś z trasy o niższym numerze. Zza kotary nie wychodzi
  graczowi przed nosem. Test przechodzi dziesięć minut ruchu i pilnuje, że nikt nie utyka.
- **Reakcja:** najbliżsi patrzą na gracza, z `crowdTalkM` można zagadać (E). Co `crowdBarkPauseS` ktoś rzuci słowo sam, a megafon
  czyta komunikat co `crowdMegaphoneS`. Teksty: `crowd.pl.json`, grupa = `group` z danych; kwestia wraca dopiero, gdy padły wszystkie.
- **Obraz (`src/scenes/hubCrowd*.ts`):** pozy wypalone raz do tekstury kości, sylwetki jako `InstancedMesh` w trzech stopniach szczegółu
  (`crowdNearM`, `crowdMidM`; najdalszy ma zlepione wierzchołki). Odrzuca się każdego, kto jest poza kadrem albo w schowanym pokoju.
  Każda osoba ma kapsułę, więc gracz przez nią nie przechodzi.
- **Dodawanie ludzi:** tylko w `tools/hub/kamienna/_crowd.mjs`. Generator sprawdza podłogę, meble, trasy i bliźniaków.
- **Debug:** `?scene=hub&debug=1&strength=<liczba>` podmienia stan osobowy; `query('hubCrowd')` zwraca `{ headcount, people, visible }`.

Dźwięk: rodzaje `murmur`, `press` i `hammer` (`src/audio/stationSounds.ts`) z pogłosem sklepienia liczonym po pętli. Musztra nie jest
pętlą: `HubCrowdView` zgłasza klatkę ciosu szeregu (`crowdStrikeS`), a scena emituje `hub_drill`, więc odgłos trafia w ruch pięści.

**Cel klawisza E.** Stacja, ślad i osoba z imieniem mają pierwszeństwo przed tłumem: anonimowy przechodzień nie przejmuje podpowiedzi,
gdy w zasięgu jest coś ważniejszego.

## Pomieszczenia i wydajność

`rooms[]` w układzie (`_life.mjs`: Kuźnia, bar, serwerownia, pompy, ściana zaginionych, czerpnia, lecznica, magazyn, sypialnia) ma obrys i drzwi. `visibleHubRooms`
(`src/world/hubRooms.ts`) zwraca wnętrza, w których stoi kamera albo których drzwi widać; `HubRoomView` chowa resztę razem z ich
mieszkańcami. Statyczna geometria wnętrza to jedna siatka na materiał, bez podziału na komórki. Wyjątkiem jest Kuźnia ze śluzą: jest
długa, więc dzieli ją `LONG_ROOM_BATCH`, a `HubRoomView.track` odrzuca kawałki poza ostrosłupem widzenia ich prostopadłościanem.
Poświaty (`glow`) dzielą jeden materiał na kształt, a barwę i siłę mają w wierzchołkach.

Pokój w głębi ma `parent` (sale Dolnej → Dolna → Kuźnia), a `links` opisuje drugie drzwi: Dolna i schody kurierów łączą się z Kuźnią
i ze śluzą, więc z góry widać ją przez bramę i okna, a z dołu nie rysuje się hala z peronami (`hubHallVisible`).
`inner` to drugi próg na drodze w głąb: Kuźnia ma nim koniec śluzy, więc z peronów Dolna rysuje się tylko wtedy, gdy promień
przechodzi przez oba otwory. Neony, okładziny i naklejki przypisuje do pomieszczeń `HubRoomView.trackLoose`; siatka na granicy
dwóch pomieszczeń należy do obu i widać ją z każdej strony. Mieszkaniec ukryty razem z salą nie liczy macierzy kości.

**Wycinanie przez otwory.** Z sąsiedniego pomieszczenia rysuje się tylko to, co mieści się w obrysie jego otworu na ekranie (`openings`:
brama i trzy okna Kuźni). Mur albo strop leżący w dwóch pomieszczeniach naraz trafia do `HubRoomView.borders` i znika dopiero wtedy, gdy
nie widać go z żadnego z nich; bez tego ściana za kuchnią Dolnej znikała, gdy brama wychodziła z kadru. `hub cull off` rysuje wszystko,
więc każde podejrzenie sprawdza się dwoma zrzutami.

## Interfejs stacji (U2)

Stacje (Warsztat, Tablica misji, Terminal talentów, Poligon) otwierają się jako pełne ekrany `ui-screen` pod stałym nagłówkiem meta; opis komponentów, układu trzech kolumn, ścieżek talentów i zakupu z potwierdzeniem: `docs/systems/ui.md` (sekcja „Kryjówka (U2)”). Zmiany zachowania względem F4: zakup w Warsztacie zawsze przez modal potwierdzenia, talent kupuje się przyciskiem w panelu szczegółów (klik/fokus tylko wybiera węzeł), reset talentów przez modal, a nie podwójne kliknięcie.

### Ujęcia interakcji

Kamera sprawdza kolejno kąty +70°, −70°, +50°, −50°, +100° i −100° względem kierunku od postaci gracza do celu. Promień do geometrii wymaga 0,25 m zapasu. Odcinki do głowy postaci, rekwizytu lub kota oraz głowy Heli w ujęciu ramenu uwzględniają tułowia i głowy mieszkańców. Ciało postaci gracza może również zasłonić miskę lub kota. Kamera wybiera pierwszy wolny kadr, a gdy wszystkie są zajęte, ten z najmniejszą liczbą przesłonięć. Odległość od punktu patrzenia wynosi 1,9 m przy ladzie i 1,6 m przy kocie. Kąt pozostaje stały przez całe ujęcie. E lub Esc rozpoczyna powrót do FPP. Pauza zatrzymuje zegar ujęcia.

- **Ramen u Heli (8 s).** Hela stawia miskę. Postać gracza podnosi ją do brody, zjada makaron i dodatki, odstawia pustą miskę i przesuwa ją w stronę Heli. Hela odbiera naczynie i wystawia pełne. Kolory składników i pozycja chwytu pochodzą z `interactions.json`.
- **Węgielek (4,5 s).** Postać gracza przyklęka, wykonuje dwa pociągnięcia dłonią i wstaje. Poza bazuje na klipie `Fixing_Kneeling`.
- **Strojenie i debug.** Czasy, granice faz i odległości kamery zawiera `tuning.hub.cutaway`. Polecenia `cutaway noodles`, `cutaway cat` oraz `cutaway skip` odtwarzają oba ujęcia i powrót. `query('hubCutaway')` podaje `active`, `kind` i znormalizowany czas `t`.
- `query('cutawayDebug')` zwraca pozycje animowanych kości i miski w świecie, pozycję spoczynkową na ladzie, rzut NDC postaci w rzeczywistej kamerze oraz kąt kadru i liczbę przesłonięć.

### Rdzenie

W warsztacie w zakładce „Odblokowania” są cztery rdzenie GEN II po 390 NOX. Lustro naprowadzające wymaga naszywki „Odbicie mistrza”, a Pętla zwrotna „Droga Rezonansu”. W zakładce „Wyposażenie” gracz wybiera jeden kupiony rdzeń mocy oraz jeden kupiony rdzeń ostrza, gdy założone ostrze ma w danych włączone ulepszenia. Przy ostrzu plazmowym gniazdo pokazuje „Ostrze podstawowe nie przyjmuje ulepszeń”. Pusty slot wyłącza efekt. Wybór trafia do zapisu wyposażenia, zapisanych buildów i wyposażenia startowego misji oraz runu. Przy odczycie tych zapisów niezgodny rdzeń ostrza jest zdejmowany. Punkt kontrolny misji i zapis pomiędzy pokojami runu zachowują liczbę użyć naliczonych do następnego Echa.

### Bloki i trasy na galerii

Wymiary `size` są lokalne względem `rotation` (XYZ, radiany). Rampa ma pochylony collider Rapiera i podpiera kapsułę gracza. Pole `yaw` zachowuje dotychczasowe znaczenie dodatkowego obrotu modelu. Prefiks `met_` wskazuje katalog modeli miejskich. Bloki `ceiling: true` są scalane osobno i znikają w ujęciach audytu `top`, `high-west` i `high-east`.

Stojący NPC może mieć stopy na poziomej płycie `walkable: true`, np. na galerii o rzędnej 5,5 m. Punkty trasy dziedziczą Y postaci. Jawne Y musi być identyczne na całej trasie. Również między punktami podłoga musi podpierać całą szerokość przejścia. Stacje i kot korzystają z poziomu `playerSpawn.y`.

W scenie `?scene=hub-setpieces` idź prosto po rampie na podest. Na wprost widać tablicę odjazdów, po prawej przeciek nad wodą. Pola `setPieces` opisuje dokument systemu renderu.

## Klaser na stole (B-Z12)

Rekwizyt `klaser_table` (`kind: "klaser"`, etykieta „Klaser legend”) to stół z księgą w barze (−3,5; −15,2), model `kz_album_table` z generatora `tools/hub/kamienna/_rooms.mjs`. Sama księga to widok w `src/scenes/hubPropView.ts` (B-Z16): ciemna okładka 0,45 × 0,32 m, grubość 6 cm, bursztynowy świecący romb z okręgiem (jak w UI Klasera), ramka i grzbiet z przetłoczeniami, podstawka z dwoma klinami (kąt 18° do wejścia do sali), addytywna poświata na okładce i na blacie oraz łagodny puls (`update(dt)`, 0,28 Hz). Stan meta nie przechowuje informacji o nieobejrzanych fragmentach, więc puls jest stały. Bez światła punktowego. E otwiera ten sam dialog co zakładka Klaser w warsztacie (`openKlaser`, stan z `meta.state.legendFragments`); `HubProps` go nie obsługuje, bo to nakładka, nie akcja z odnowieniem. Podczas otwartej księgi scena stoi jak przy odprawie (`isDebriefOpen`), a podpowiedź jest ukryta; Esc zamyka dialog i oddaje sterowanie. Test: `tests/e2e/klaserHub.spec.ts`.
