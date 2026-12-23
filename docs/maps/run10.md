# Dokument projektowy mapy `run10` — Opuszczona hala „Skład 7”

Status: **projekt architekta (2026-12-03), wiąże wykonawców.**

- Dane: `src/data/rooms/run10.json`, generator `tools/arenas/run/run10.mjs` + `_run10Kit.mjs`, `_run10Dress.mjs`.
- Wzorce: hala P4 z [run1](run1.md) (technika, słupy, belki, regały `wh_*`), [run9](run9.md) §6 (nauczki o świetle, wydajności, gęstości — **wiążą**), [kontrakt pokoi](../systems/rooms.md), [ADR 0006](../adr/0006-neon-noir.md).
- Pule: mapa poza `roomPools` do akceptacji właściciela (jak run9).

## 1. Idea miejsca

Dawny skład wysokiego składowania Kurogane, zamknięty po pożarze i bankructwie podwykonawcy. Kilka lat bez prądu. Szabrownicy wynieśli, co się dało: wyłamali klatkę depozytową, rozpruli skrzynie, przewrócili regały, szukając towaru. Potem przyszli bezdomni i ktoś gorszy od nich — na ścianach rosną mroczne graffiti, w kącie jest „kapliczka” ze świeczkami i tysiącem kresek na ścianie.

**Jedno wielkie pomieszczenie.** Bez ścian działowych. Orientację dają strefy wyposażenia, ogniska i słupy, a nie pokoje.

Nastrój: **mrok, rdza, ząb czasu.** Lampy pod dachem są rozbite i martwe (część zwisa na jednym kablu). **Jedyne ciepłe światło to ogniska w beczkach i z palet.** Przez trzy dziury w dachu wpada zimny, słaby blask nocy i kapie woda do kałuż. Między ogniskami jest naprawdę ciemno — gracz przechodzi od światła do światła.

### 1.1. Przebudowa z grudnia 2026: „Ćma”

- Znakiem hali jest **Ćma** (`run10_moth`, rozpiętość 11,7 m): mieszkańcy zespawali ją ze znaków drogowych, zębatek i butelek i powiesili nad trzema ogniskami obozu (0; 6). Jej znak wita gracza na plandece nad wejściem (`run10_mural`, z 24,5).
- Ściany: lamperia ze złuszczonej zielonej cegły (`run10_green`), wyżej bielona cegła (`run10_lime`) na przemian z blachą; motyw `mothDepot`, rzadsza mgła i jaśniejsze tło. Ogniska nadal są jedynymi lampami, ale między nimi widać bryły.
- Zabudowa ścian: prycza, szafki, rury, palety i ołtarzyki Ćmy (`run10_wall_*`). Drobny złom sprzed ścian ustępuje zabudowie.
- Mechanizmy: **hak suwnicy** (dźwignia na słupie (10; 24), zrzut palety z silnikiem na przejście (10; 17)), **Ćma pod prądem** (rozdzielnia na słupie (0; 12), iskry na całe obozowisko, odnawia się), **szafka kierownika** na antresoli (zapas).
- Leżący regał i wrak pomostu mają zejścia dla wrogów (deski, podest), więc nie są bezpiecznymi półkami. Południowy odcinek pomostu kończy się na z = −1,9.

## 2. Układ

Metry świata. `+X` wschód, `+Z` południe (wejście), `−Z` północ (wyjście). Posadzka `y = 0`. Obrys hali `X ∈ [−30, 30]`, `Z ∈ [−42, 42]` (60 × 84 m, ~5000 m²). Dach 13 m (kratownice na 11–13 m), siatka słupów `wh_hall_column` co 10 m w X (`X = −20, −10, 0, 10, 20`) i co 12 m w Z.

```text
          X=-30        -10          10          30
  Z=-42   +-----------[EXIT brama]-----------------+
          | H5 BIURO NA ANTRESOLI | H6 KAPLICZKA   |
          |   y=4.2, schody       | + wyłamana     |
          |   pomost wzdłuż W     |   klatka       |
  Z=-24   |- - - - - - - - - - - - - - - - - - - - |
          | H2 ALEJE WYSOKIEGO    | H3 NISKI SKŁAD |
          |   SKŁADU (8 m)        |  przewrócone   |
          |   domino regałów,     |  regały 2,5 m, |
          |   regał oparty=tunel  |  kartony, szaber|
  Z=  0   |          H4 OBOZOWISKO (centrum)       |
          |   3 beczki, materace, plandeki, wózki  |
  Z= 18   |- - - - - - - - - - - - - - - - - - - - |
          | H1 DOKI ZAŁADUNKOWE: rampy, bramy      |
          |   rolowane (1 wybita), wrak wózka      |
  Z= 42   +-----------------[ENTRY]----------------+
```

| ID | Strefa | X | Z | Dominanta światła | Rozpoznanie w sekundę |
|---|---|---|---|---|---|
| H1 | Doki załadunkowe (start) | −30…30 | 18…42 | 2 beczki + zimny blask przez wybitą bramę | rząd 5 bram rolowanych w ścianie południowej (jedna wybita, jedna do połowy), podesty dokowe 1,2 m z rampą, rdzawy wrak wózka widłowego, rozbita naczepa przy bramie |
| H2 | Aleje wysokiego składu | −30…0 | −24…18 | 1 ognisko z palet w alei + dziura w dachu | 4 rzędy regałów 8 m; środkowe dwa padły jak domino na sąsiednie (ukośne cienie); jeden regał oparty o drugi tworzy przechodni tunel; rozsypane palety |
| H3 | Niski skład | 0…30 | −24…18 | 2 beczki | przewrócone regały 2,5 m (pół na pół leżą/stoją), rozprute skrzynie, morze kartonów, wózki sklepowe, ślady plądrowania |
| H4 | Obozowisko (centrum) | −12…12 | −6…12 | 3 beczki w trójkącie (najjaśniejsze miejsce mapy) | materace, plandeki na linkach między słupami, wózki sklepowe z dobytkiem, krzesła, graffiti na słupach |
| H5 | Biuro kierownika na antresoli | −30…−8 | −42…−24 | 1 beczka pod antresolą + ognisko w biurze w beczce (widać przez wybite okna) | antresola `y = 4.2` z biurem (wybite szyby), dwoje schodów stalowych, pomost wzdłuż ściany zachodniej do `Z = 0` (środkowy odcinek zawalony — leży na posadzce, nie da się przejść, pomost ma dwa ślepe końce z zejściami) |
| H6 | Kapliczka i wyłamana klatka | 0…30 | −42…−24 | świece (bez światła punktowego) + 1 beczka | ściana „kapliczki”: największe graffiti mapy (DEAD INSIDE, oczy, kreski), świece, krzesło przodem do ściany; obok wyłamana klatka depozytowa (siatka rozcięta, drzwi wyrwane), puste skrzynie broni |

Przejścia między strefami są otwarte — granice wyznaczają linie regałów, rumowiska i słupy z luką ≥ 3 m co najwyżej 15 m.

### 2.1. Pion

- Podesty dokowe H1 `y = 1.2` z rampą 1:6 i schodkami.
- Antresola H5 `y = 4.2` (biuro 10 × 8 m + taras przed nim), dwoje schodów (z H4 i z H6 strony), pomost 2 m szerokości wzdłuż ściany zachodniej `X ∈ [−30, −28]` do `Z = 0`, przerwany zawaleniem przy `Z ∈ [−16, −10]` — oba końce mają drabinę/schody w dół.
- Stos rumowiska i przewróconego regału w H2 tworzy wejście na leżący regał `y ≈ 1.6` (pozycja strzelecka).
- Nic powyżej 4,2 m nie jest grywalne. Korony regałów niegrywalne.

### 2.2. Walka

- 18 spawnów w całej hali, w każdej strefie ≥ 2, żaden w polu widzenia startu.
- Wymiana ognia na dystansach 10–35 m w H2/H3 (długie aleje vs. gęste rumowisko), zwarcie wokół obozowiska i w tunelu z opartego regału, strzelec z antresoli H5 i z leżącego regału.
- Osłony: niskie (skrzynie, materace pod palety, beczki, wraki) i wysokie (regały, słupy, naczepa).
- Beczki z ogniem: kolizja beczki; ogień sam nie zadaje obrażeń (bez `hazards`).

### 2.3. Światło (najważniejsze dla oceny)

1. **Rozbite lampy:** ~30 opraw pod kratownicami — część `ab_ceiling_lamp_broken` (rozbita, bez świecenia), kilka zwisa na jednym kablu (`ab_ceiling_lamp_dangling`), 2 iskrzą (`ambientFx: sparks`, rzadko). **Żadna nie świeci.**
2. **Ogniska:** 10–12 źródeł (`ab_burn_barrel` + ognisko z palet `ab_pallet_fire`). Każde: efekt `fire` (płomienie, iskry, dym), światło punktowe `#ff9a3c`…`#ffb347` (pomarańcz/bursztyn, **nie czerwień**), `flicker: { pattern: "fire" }`, 1,2–1,5 m nad posadzką, zasięg 9–14 m. Na posadzce plama sadzy (`ab_soot_scorch`).
3. **Zimny blask nocy:** 3 dziury w dachu (`setPieces: lightShaft`, `#3d7bff`, słabe), pod nimi kałuże, kapanie (`drip`), opadły blach dachowy. To nie ma rozświetlać — tylko obrysować bryły.
4. Jedna zielona tabliczka awaryjna `WYJŚCIE` nad bramą wyjścia (szyld `neon`, migotanie `fail`) — jedyny „elektryczny” punkt; prowadzi gracza.
5. Profil pogody `abandonedHall`: brak opadu, gęsta niska mgła/kurz `#0e1118`, ciemna hemisfera, słabe światło kierunkowe. Cel: między ogniskami bryły czytelne jako sylwetki (zakres ADR 0006 dla cieni), a nie czarna dziura. Strojenie na zrzutach.
6. Reguły run9 §6 obowiązują (≤ 64 świateł, ≥ 1,6 m od ściany, `groundGlow: false`, `floorY`, zero `cone`).

### 2.4. Rdza, ząb czasu, plądrowanie

- Ściany: blacha falista z rdzą (`rust`, `corrugated`), dolne 2 m beton z zaciekami; liczne zacieki rdzy (`met_rust_drips`, `leak_streak`), łuszcząca się farba.
- Posadzka: spękany, brudny beton (`concrete_raw_cast` + decale), pęknięcia, plamy oleju, kałuże, popiół wokół ognisk, rozsypany gruz i szkło pod lampami, wydeptane ścieżki z kartonów.
- Plądrowanie: rozprute skrzynie (`ab_crate_broken`), wywrócone palety, kartony, otwarta wyłamana klatka, wybite szyby biura, ślady łomu.

### 2.5. Graffiti (mroczne, niepokojące; bez czerwieni i magenty)

Farba: kość/brudna biel, czerń, chorobliwa zieleń, fiolet UV. Min. 14 graffiti, każde osobna tekstura `decals/ab_graffiti_*`:
`DEAD INSIDE` (wielkie, kapiące, kapliczka), ściana oczu, wydrążona twarz bez oczu, `NIKT NIE WRACA`, kreski liczenia dni z datami, uśmiechnięta wysoka postać, odciski dłoni, `ONI SŁUCHAJĄ`, spirala, `NIE ŚPIJ`, czaszka z koroną z drutu, `TU BYŁ TYMEK` przekreślone, strzałka w dół `NIE SCHODŹ`, napis `PUSTO` na słupie. Rozmieszczenie: każda strefa ≥ 2, słupy obozowiska, ściana kapliczki ≥ 4 nakładające się.

## 3. Fundamenty (nowe w silniku i zasobach)

### 3.1. Silnik (`src/`)
- `ambientFx.kind: "fire"` — płomienie (animowane billboardy addytywne), unoszące się iskry, ciemny dym; parametr `rate`/skala; pooling/instancing; kosmetyczne (`Math.random` dozwolony). Opcjonalnie `"smoke"` sam dym.
- `flicker.pattern: "fire"` — nieregularne pulsowanie natężenia światła ognia.
- Nowych materiałów bloków nie ma: ściany z istniejących `rust`, `corrugated`, `smog_soot_wall`, posadzka `concrete`/`concrete_raw_cast` + decale (`crack_floor`, `oil_stain`, `met_rust_drips`, `leak_streak`, `puddle*`).
- Profil pogody `src/data/weather/abandonedHall.json`.
- Scena testowa ognia (np. `?scene=fire-test`) lub wykorzystanie `room-test`.

### 3.2. Modele Blender — zestaw `tools/blender/sets/warehouse_abandoned.py` (prefiks `ab_`)
`ab_rack_tall_toppled` (regał 8 m leżący na boku, wygięty), `ab_rack_tall_leaning` (regał oparty pod ~35°, do tunelu), `ab_rack_low_toppled`, `ab_rack_low_damaged` (stojący, brak półek), `ab_ceiling_lamp_broken`, `ab_ceiling_lamp_dangling` (na jednym kablu), `ab_burn_barrel` (rdzawa beczka z otworami, zwęglone drewno w środku; płomień z VFX), `ab_pallet_fire` (krąg cegieł, połamane palety), `ab_mattress_camp`, `ab_tarp_shelter`, `ab_shopping_cart`, `ab_cardboard_scatter`, `ab_crate_broken`, `ab_debris_pile` (gruz + blachy), `ab_roof_sheet_fallen`, `ab_forklift_wreck`, `ab_shutter_door` (warianty: zamknięta, do połowy, wybita/wygięta), `ab_cage_fence_torn`, `ab_candle_shrine`, `ab_catwalk_collapsed`. Materiały z rdzą, roughness ≥ 0,6, interaktywne nic.

### 3.3. Tekstury
Decale graffiti z §2.5, posadzka: `ab_soot_scorch`, `ab_ash_circle`, `ab_glass_shards` (kreski liczenia dni to `ab_graffiti_tally`).

## 4. Kryteria akceptacji
1. `node tools/levels/mapAudit.mjs run10` → 0 error, 0 warn; `"run10": 0` w baseline; `npm run check` zielone.
2. `tests/unit/run10Navigation.test.ts` (start → wyjście, 18 spawnów osiągalnych, antresola z obu schodów, oba końce pomostu, tunel w H2, brak pustego kwadratu > 8 m) i `run10Mounts.test.ts` (≤ 64 świateł, każde przy widocznym źródle ognia lub szyldzie, ≥ 1,6 m od ścian).
3. Każdy kadr `shots`: ≤ 800 wywołań rysowania (cel ≤ 650), ≤ 1,0 mln trójkątów.
4. Sześć kadrów FPP rozpoznawalnych w sekundę; ogień jest jedynym ciepłym światłem; graffiti czytelne w blasku ognisk.
5. **Ocena architekta ≥ 7,5/10.**

## 5. Wdrożenie (2026-12-03)

Generator: `tools/arenas/run/run10.mjs` (zapis `src/data/rooms/run10.json`, `node tools/arenas/run/run10.mjs`) z plikami `_run10Kit.mjs` (powłoka: posadzka, ściany, dach z dziurami, kratownice, schody, balustrady), `_run10Zones.mjs` (konstrukcje i wyposażenie stref, ogniska, kontrola łączności siatki 1 m) i `_run10Dress.mjs` (oprawa: światła, lampy, snopy, graffiti, decale, zrzuty kontrolne `shots`). Tłumaczenie nazwy: `src/data/i18n/en/rooms/run10.json`. Testy: `tests/unit/run10Navigation.test.ts`, `tests/unit/run10Mounts.test.ts`; `run10` dopisany do `tests/unit/mapAudit.baseline.json` (`{}`) i do listy „bez ostrzeżeń” w `mapAudit.test.ts`. Mapa nie trafiła do `roomPools`. Podgląd: `?scene=room-test&room=run10&debug=1`.

### 5.1. Liczby

| | |
|---|---|
| Bloki | 1032 (w tym 35 słupów `wh_hall_column` z łatą zasłaniającą fabryczną tabliczkę „04”) |
| Dekoracje (`decor`) | 123 (33 lampy sufitowe: 22 `ab_ceiling_lamp_broken`, 11 `ab_ceiling_lamp_dangling`, w tym po jednej w każdym snopie; reszta to płaskie kartony i odłamki) |
| Światła punktowe | 17: 15 ognisk (`flicker: fire`, `#ff9a3c`…`#ffb347`, 1,45–1,5 m nad posadzką, zasięg 17–17,5 m, moc 62–75), 1 słabe światło świec kapliczki, 1 zielone światło szyldu wyjścia (`flicker: fail`); limit 64 |
| `ambientFx` | 29: 15 × `fire` (beczki skala 1,7 i rate 30, ogniska z palet skala 2,5 i rate 42), 2 × `sparks`, 6 × `drip`, 6 × `smoke` (lekkie smugi 3–4 m nad posadzką) |
| `setPieces` | 3 × `lightShaft` `#3d7bff` pod dziurami dachu 4 × 4 m: (−14, −5), (16, −13), (−14, 27) |
| Szyldy `signs` | 1 (neon `arrow`, zielony, `flicker fail`, przy szyldzie wyjścia) |
| Decale | 193, wszystkie `lit: true`: 62 ścienne (29 graffiti z 14 tekstur, plakaty, 10 dużych zacieków 1,4–1,8 × 2,1–3,6 m), 131 podłogowych (sadza, popiół, szkło, pęknięcia, olej, kałuże, oznaczenia) |

Rekwizyty na strefę (bloki z modelem poza słupami + dekoracje poza lampami + decale ścienne) oraz decale podłogowe:

| Strefa | Rekwizyty | Decale podłogowe | Graffiti | Światła |
|---|---:|---:|---:|---:|
| H1 Doki | 107 | 21 | 5 | 2 |
| H2 Aleje | 87 | 17 | 4 | 2 |
| H3 Niski skład | 76 | 14 | 3 | 2 |
| H4 Obozowisko | 63 | 9 | 6 | 3 |
| H5 Biuro na antresoli | 54 | 6 | 3 | 2 |
| H6 Kapliczka | 56 | 6 | 8 | 3 |

Wszystkie bloki używają istniejących materiałów (`concrete`, `concrete_raw_cast`, `rust`, `corrugated`, `metal`, `trim`, `machine`, `tread_plate`, `boardwalk_planks`, `scaffold_planks`, `roof_tar`, `neon_green`). Każdy 6-metrowy odcinek ściany ma coś na wysokości oczu.

### 5.2. Pomiary i audyt

- `node tools/levels/mapAudit.mjs run10`: 0 error, 0 warn (same `info`: szacunki `drawBudget`, `narrowPassage`/`blockingTheRoute` między regałami, schodki bez balustrady, światło ogniska z palet 0,81 m nad modelem, brak `signs` poza strzałką).
- Zrzuty `shots` (`artifacts/run10/r7/`, 1920 × 1080, `renderInfo`, `stats.json`): 231–469 wywołań rysowania (najwięcej w kadrze startowym; limit 800, cel 650) i 741–842 tys. trójkątów (limit 1,0 mln); zapas ok. 158 tys. trójkątów.
- Zimny blask: słaby, obrysowuje bryły; snop z dziury widać z kadru startowego.

### 5.3. Odstępstwa od szkicu (świadome)

1. **Wysokość regałów 6 m**, nie 8 m: istnieje tylko model `wh_pallet_rack` (4 × 6 × 1,2 m). Przewrócone regały `ab_rack_tall_toppled` mają 8 m długości, jak w szkicu. Rzędy A (x = −26) i B (−20), C (−10), D (−3); B i C stoją na liniach słupów z przerwami 4 m.
2. **Domino:** dwa przewrócone regały w alei B–C (z = −17 i z = 7). Pierwszy ma kolizję `walkable` na `y = 1,62` i blaszaną rampę (`corrugated`) od południa; drugi jest osłoną.
3. **Tunel pod opartym regałem:** `ab_rack_tall_leaning` w alei C–D (x = −6,5, z = −9) jako dekoracja z niewidoczną, pochyloną płytą kolizji (obrót wokół Z). Przejście ma ok. 3 m szerokości (test sprawdza trasę nawigacji).
4. **Pomost zachodni:** odcinek północny `Z −27…−16` (dołącza do antresoli) kończy się schodami w dół do `Z = −9,6`; zawalenie to pas `Z −9,6…−3,5` z leżącym `ab_catwalk_collapsed`; odcinek południowy `Z −3,5…0` to ślepy kikut z zejściem schodami w kierunku południowym. W szkicu zawalenie było przy `Z −16…−10`.
5. **Schody stalowe** są pełnymi stopniami (`tread_plate`, 0,21 × 0,32 m, od posadzki), bez balustrady po bokach; balustrady mają krawędzie antresoli i pomostu. Podesty dokowe H1: schody (6 stopni) i rampa 1:6.
6. **Szyld wyjścia:** brak tekstury `signs/…WYJŚCIE`, więc szyld to fragment (`textureBand`) decala `mall_exit_stencil` 1,2 × 0,6 m na ciemnej bryle `machine`, z zielonym światłem `flicker: fail`, cienkim paskiem `neon_green` i neonem `arrow` (jedyny wpis `signs`, wymagany przez audyt `emptyRoom`). Wejście i wyjście zamyka rolet `ab_shutter_door_half` (wybita brama `…_broken` stoi na doku przy x = −12; audyt traktuje ją przy bramie wyjścia jako duży model bez kolidera).
7. **Drzwi** wejścia i wyjścia leżą 0,5 m wewnątrz posadzki (`z = ±41,5`), jak w run9; inaczej nawigacja nie dochodzi do celu poza obrysem.
8. **Decale oświetlane (`lit`).** Decale były nieoświetlone (`MeshBasicMaterial`), więc świeciły jednakowo w ciemności, a `tint` i `opacity` na zrzutach nie zmieniały wyglądu. Dodano opcjonalne pole `lit` (`dressingSchema.ts`, `render/city/decals.ts`): `lit: true` daje `MeshLambertMaterial` reagujący na światła punktowe, hemisferę i mgłę, z `tint`/`opacity`; domyślnie bez zmian dla innych map. W run10 wszystkie decale są `lit`, więc graffiti daleko od ognia giną w mroku, a w blasku są ciepłe i czytelne. Plamy oleju i kałuże mają ciemny szarobrązowy tint i `opacity` 0,55–0,6. Graffiti leżą na płytach z `concrete` (0,05 m), żeby cała naklejka mieściła się na jednej bryle (test `cityDecalBounds`); panele ścian mają 6 m (między żebrami), nie 3 m, pas dolny to `smog_soot_wall`, górny naprzemiennie `rust` i `corrugated`.
9. **Kontrola łączności:** walidator pokoju liczy osiągalność na siatce 1 m, więc generator rozmieszcza rekwizyty tylko tam, gdzie nie odcinają żadnej osiągalnej komórki, i dokłada osłony w pustych kwadratach > 7,5 m (test: ≤ 8 m).
10. Zielone światło szyldu wisi 1,6 m od ściany (reguła ≥ 1,6 m z run9), więc audyt widzi je jako `lampWithoutFixture` na poziomie `info`.

### 5.3a. Runda r6

- **Płomienie z bliska:** `CityParticleBatch.render(camera, growth, nearFade)` zmniejsza cząstki bliżej niż `nearFade × rozmiar` od kamery (`tuning.city.ambientFire.*.nearFade`: płomień 3,2, dym 1,4, żar 0); ognisko z palet z 3 m nie zasłania już ekranu. Test: `tests/unit/particleNearFade.test.ts`.
- **Pierwszy kadr:** `playerSpawn` (5, 0, 39,5) leży między słupami, oś widoku jest wolna; barek `f02` stoi 8 m z przodu, snop świetlny nr 3 przeniesiony na (−3, 26,5). Drzwi wejścia zostają w x = 0.
- **Plądrowanie:** generator dokłada rekwizyty tam, gdzie najbliższy rekwizyt jest dalej niż 3,3 m (`fillBare`), płaskie kartony i blachy oraz 52 dodatkowe decale posadzki (pęknięcia, olej, szkło), wszystkie `lit`.
- **Regały:** ok. 40% modułów rzędów A–C runęło (pięć leżących `ab_rack_tall_toppled` wzdłuż rzędów), przy reszcie stoją `ab_rack_low_damaged`, rozbite skrzynie i gruz; domino i tunel zachowane. Leżący regał z pozycją 1,6 m przesunięty na z = −15 (rampa od z = −6,6), przy schodach antresoli niskie burty.
- **Powietrze:** sześć emiterów `smoke` pod dachem i nad obozowiskiem, `fog.heightM` 3,6 (było 2,2).
- Spawny nr 3, 9, 13 i 7 przeniesione (nowy punkt startu zmienił widoczność); po zmianie audyt: 0 error, 0 warn.

### 5.3b. Runda r7

- **H4 Obozowisko:** trzy beczki w trójkącie ok. 5,6 m (−2,8/2,6, 2,8/2,6, 0/7,4, moc 100), dwie plandeki przy słupach, sześć materacy, pięć wózków, sześć krzeseł, ławki i skrzynki, dwa namioty oraz dwie linki z praniem (`trim` + panele `fabric`, ≥ 2,25 m nad posadzką) między słupami z = 0 i z = 12. Kadr `h4-oboz` stoi 10 m od środka obozu.
- **Pierwszy kadr:** beczka f02 na (5,2, 33,2) przed graczem (nieco z prawej), snop nr 3 na (0,5, 26) na osi widoku, żar f01 przeniesiony na (−5,2, 27,5), graffiti na słupach (0, 24) i (10, 24).
- **Pustka wokół kamer:** `c.avoid` (pozycje kamer `shots` i start gracza) blokuje `put` i płaskie dekoracje w promieniu 3 m (poza konstrukcjami z `CRITICAL`), więc `fillBare` nie kładzie gruzu przed kamerą.
- **Płomienie z daleka:** `CityParticleBatch.render(..., minAngle)` nie pozwala cząstce płomienia być mniejszą niż 0,05 rad (maks. 2,2 × rozmiaru); rdzeń płomienia jaśniejszy i większy (`coreShare` 0,45, rozmiar × 0,75). Near fade bez zmian.

### 5.4. Znane braki

- Pomarańczowa tabliczka „04” jest częścią modelu `wh_hall_column` (nie do zmiany w tym zadaniu); zasłania ją ciemna łata `machine` na licu +Z każdego słupa. W blasku ognia łata jest pomarańczowa jak wszystko, ale daleko od ognia jest ciemna (tabliczka modelu świeciła zawsze).
- Ogniska mają własne źródła w H2 (f03, f04, f13), pod antresolą (f10, f15) i przy klatce H6 (f14); pas x −10…10, z −30…−24 jest nadal skromnie oświetlony.
- Pas podłogi tuż przy ognisku jest mocno rozświetlony (ciepła plama z soczystą sadzą); ognie są hojne, żeby ściany 6–8 m dalej były czytelne.
- Brak e2e dla run10; wizualna kontrola tylko zrzutami `room-test`.

### Poprawki po zgłoszeniach

Współrzędne w metrach, w kolejności (x, y, z). Tabela podaje miejsca zauważonych
usterek przed poprawką.

| Miejsce | Usterka i poprawka |
|---|---|
| Graffiti na słupach (0, 2.75, 0.445), (0, 1.75, 11.555), (−10, 2.7, 0.445), (10, 2.7, 0.445), (−10, 1.7, 11.555), (10, 1.7, 11.555), (0, 2.7, 24.445), (10, 2.7, 24.445) | Obrys kolizji sięgał dalej niż stalowa półka, a napisy wystawały też na boki. Zamocowano osiem blach do rzeczywistych półek słupów. Łaty zasłaniające fabryczne tabliczki na 35 słupach przysunięto do tych samych półek. |
| Kapliczka, płyta (29.675, 2.8, −33) | Wystający pas przy y = 4,6 m przecinał płytę i zasłaniał górę napisów. Pas kończy się przy krawędziach płyty. |
| Gruz (−12, 1.2, 37.2) oraz kartony i blacha np. (−17.15, 1.2, 41.37), (11.62, 1.2, 41.61), (24.3, 0, 6.61) | Gruz przesunięto za krawędź podestu na z = 39,55. Generator sprawdza obrócone obrysy dekoracji względem płyt i przeszkód. Dla każdej niepoprawnej pozycji próbuje sąsiednich miejsc, a przy braku miejsca pomija dekorację. |
| Zawalony pomost (−28.4, 0, −6.6), szafa (−29.2, 4.2, −37), szafa serwerowa (−29.2, 4.2, −39.6) | Modele wchodziły w ścianę lub jej żebra. Pomost przesunięto na x = −28,02, szafy na (−28.8, 4.2, −37.3) i (−28.75, 4.2, −39.6). Generator odrzuca rekwizyty wystające poza wewnętrzne lico obwodowych ścian, np. gruz (28.81, 0, −3.33) i kontener na odpady (29.27, 0, 0.62). |
| Oparty regał (−6.5, 0, −9) | Jedna ukośna bryła przecinała puste pola ram i omijała część metalowych elementów. Kolizje odpowiadają teraz ramom, wspornikom i dolnym deskom. Regał stoi na x = −6,4. |
| Obozowisko, plandeki planowane przy (−8, 0, 8.6) i (8, 0, 8.8) | Generator pomijał oba zajęte miejsca. Plandeki stoją przy (−2.5, 0, 11) i (11, 0, 8.8). Cztery linki na z = 0 i 12 dosunięto do stalowych półek słupów. |
| Schody H5 (−16, 0, −20.55), (−5.6, 0, −33), zachodni pomost (−29, 0, −9.6) i (−29, 0, 6.4) | Dodano poręcze na odsłoniętych bokach. Południowy bieg antresoli dochodzi do krawędzi pokładu w z = −27. |
| Progi (0, 0, 41.5) i (14, 0, −41.5) | Za podniesionymi roletami można było opuścić obrys posadzki. Dodano nadproża i zamknięte przedsionki z podłogą do z = ±43,8. |
| Lampy poza pasami kratownic, np. (−24.22, 10.49, −36.27), (11.15, 10.49, −12.30), (−12.49, 10.91, 35.98) | Wyrównano lampy do pasów nośnych kratownic. Światła f03 i f06 odpowiadają ogniskom z palet, a zielone światło odpowiada szyldowi wyjścia. |
| Kałuże (−14, 0.02, −5), (16, 0.02, −13), (0.5, 0.02, 26) i ich mniejsze nakładki. Pęknięcia i plamy m.in. (22.4, 0.0125, 35.07), (11.78, 0.0125, 4.64), (24.11, 0.0125, 14.75), (20.64, 0.0125, −2.08), (22.39, 0.0125, 31.62), (21.7, 0.0125, 30.32), (−12.11, 0.0125, −29.62) | Przecinające się naklejki dostają warstwy oddalone o co najmniej 2 mm. |
| Spawny (−7.7, 0, 21.75) i (−13, 0, 14.5) | Były widoczne od wejścia. Przeniesiono je na (−15.29, 0, 22.21) i (−18, 0, 12). |
| Paleniska f01–f15, np. beczka f02 (5.2, 0, 33.2) i palety f03 (−15, 0, −2.4) | Obniżono podstawy emiterów i zmniejszono rozrzut startowy płomieni. W beczce punkt narodzin w poziomie mieści się w jej otworze. |

Na low renderer wybierał co czwartą pozycję z listy żywych cząstek. Gdy jedna
gasła, indeks pozostałych się przesuwał i część płomieni pojawiała się lub
znikała w tej samej klatce. Jakość zmienia teraz tempo emisji u źródła, a
narodziny rozkładają się w czasie kroku. Osobno poszerzono frustum dla świateł
już przydzielonych, żeby mały ruch kamery przy krawędzi kadru nie powodował
naprzemiennego wygaszania i rozjaśniania. Ranking korzysta z intensywności
bazowej, a migotanie mnoży końcową emisję światła.

Scena do szybkiego sprawdzenia `?scene=room-test&room=run10&debug=1`. Na low
podejdź od startu do beczki f02, powoli przesuwając skraj kadru przez ognisko.
W H2 przejdź pod opartym regałem i wejdź po rampie na przewrócony regał.
Sprawdź też mocowania napisów na słupach H4 i dojście od obu stron antresoli.

## Przegląd błędów (2026-12-03)

Pozycje w metrach, w kolejności (x, y, z). Dla usterek montażu podano pozycje sprzed poprawki.

| Błąd | Pozycja | Poprawka |
|---|---|---|
| Oprawy przecinały słupy i ich głowice. | (−0.234, 10.91, −24), (10.891, 10.49, −24), (0.294, 10.49, 0), (−1.479, 10.49, 12), (10.879, 10.91, 12), (1.042, 10.91, 24), (0.394, 10.49, 36) | Oprawy odsunięto wzdłuż pasów kratownicy na podstawie obróconych AABB. Szkło i iskry przesunięto razem z oprawami. |
| Oparty regał przecinał stojące regały. Część podłużnych trawersów nie zatrzymywała kapsuły. | (−6.4, 0, −9), (−3, 3, −11), (−3, 3, −7) | Rozdzielono obwiednie trzech modeli i dodano cienkie kolizje wzdłuż trawersów. Kapsuła przechodzi tunelem po posadzce. |
| Na stanowisku nad przewróconym regałem kolizja tworzyła niewidoczną płaszczyznę nad ramą. Przy zejściu poza rampę spadek wynosił 1,62 m. | (−15, 1.62, −15) | Dodano widoczną blaszaną nawierzchnię od rampy i trzy odcinki poręczy. |
| Niska przerwa pod poręczami na odsłoniętych schodach. | (−16.42, 3.15, −25.24), (−16.42, 3.36, −25.56), (−16.42, 3.78, −26.20), (−16.42, 3.99, −26.52), analogiczne biegi od wschodu i przy zachodnim pomoście | Dodano środkowe pasy do istniejących poręczy. |
| Od strony tarasu można było próbować skoku ze skrzyń na dach biura. | Dach przy (−24.9, 7.45, −33.9) i (−19.9, 7.45, −37.9), przykładowa skrzynia przy (−19, 5.3, −29.1) | Odsłonięte krawędzie dachu mają widoczną osłonę z blachy do y = 9 m. |
| Wybita roleta przecinała ścianę. Kartony przecinały obwiednie pozostałych rolet, a żebro nad wyjściem przechodziło przez prowadnice. | Roleta (−12, 1.2, 41.55), kartony (−21.78, 1.2, 40.23) i (11.62, 1.2, 40.61), pas nad bramą (14, 4.6, −41.64) | Cofnięto krawędź pasa poza prowadnice. Pozycje rolet wynikają z ich AABB, a rozmieszczenie kartonów uwzględnia zamontowane rolety. |
| Podniesione rolety miały zastępcze nadproże niższe o 12 cm od dolnej krawędzi modelu. Brakowało kolizji prowadnic. | (0, 2.38, 41.48), (14, 2.38, −41.48), boczne prowadnice obu progów i doków (x osi bramy ± 2,44 m) | Kolizje odpowiadają kurtynom i prowadnicom. Dolna krawędź podniesionych kurtyn jest na 2,50 m, a przedsionki nadal są osiągalne. |
| Pełne kolizje paneli klatki sięgały do przodu i tyłu na całej szerokości, choć siatka odgina się tylko przy rozcięciach. | (5.2, 0, −40.4), (8.5, 0, −40.4), (3.4, 0, −37.8), (8.5, 0, −37.2) | Zastąpiono pełne obwiednie cienkimi kolizjami prostych odcinków, odgiętych fragmentów i ram. |
| Strzałka wyjścia odstawała od ściany, a punkt zielonego światła był odsunięty od widocznego źródła. | (12.3, 5.75, −41.68) i (14, 5.9, −40.1) | Strzałka ma pełną płytę montażową. Zielone światło jest pod oprawą na wsporniku i w odległości ponad 1,6 m od ściany. |
| Rozbryzgi trzech snopów były 10 cm za wysoko względem nominalnego offsetu renderera. | (−14, 0.109, −5), (16, 0.109, −13), (0.5, 0.109, 26) | Snop kończy się na y = 0. Renderer odkłada pierścień 9 mm nad posadzką. |
| Kwadratowe tekstury pęknięć, oleju i szkła były losowo rozciągane na dwóch osiach. | 52 decale posadzki, np. (22.4, 0.0125, 35.07), (11.78, 0.0125, 4.64), (24.11, 0.0125, 14.75) | Zachowano rozrzut skali i obrotu z generatora przy proporcji 1:1. Ponownie wyliczono odstępy warstw. |
| Sylwetki spawnów były częściowo lub w całości widoczne od startu albo od bramy. | Punkty w tabeli poniżej | Przeniesiono 16 punktów za widoczną geometrię. Wszystkie 18 mieści kapsułę i ma dojście; liczba punktów w strefach spełnia próg mapy. |

| Spawn przed poprawką | Spawn po poprawce |
|---|---|
| (−16.5, 0, 27) | (−21.25, 0, 23.35) |
| (−15.29, 0, 22.21) | (−22.75, 0, 22) |
| (−26.92, 0, 14.78) | (−28.15, 0, 16.95) |
| (−13.7, 0, 3.25) | (−17.75, 0, −1.15) |
| (−18, 0, 12) | (−24.6, 0, 8.5) |
| (−24, 0, −7.5) | (−23.85, 0, −7.3) |
| (−6.5, 0, −1.5) | (−4.75, 0, −1.5) |
| (16.5, 0, 11) | (21.05, 0, 9.7) |
| (20, 0, 5) | (22.6, 0, 7.2) |
| (18, 0, −15) | (17.3, 0, −15.25) |
| (9, 0, −9) | (9.9, 0, −13.15) |
| (−8, 0, −1) | (−5.05, 0, −4.05) |
| (−6.5, 0, 5) | (−3.9, 0, 3.05) |
| (−17.8, 4.2, −34.5) | (−18.25, 4.2, −34.75) |
| (12, 0, −31) | (10.75, 0, −30) |
| (24, 0, −36) | (22.85, 0, −35.5) |

Proceduralny rozsyp i osłony zostały przeliczone po zmianie obrysów. Zachowano 18 spawnów, sześć stref, oba progi, profil pogody i układ 15 palenisk.

**Dla architekta**

- `mapAudit` nadal zwraca dwa wpisy informacyjne `lampWithoutFixture` przy paleniskach (−15, 1.45, −2.4) i (10.5, 1.45, −15). Kod mierzy odległość do paneli i fizycznych brył, więc pomija płomień z `ambientFx: fire` widoczny nad paletami. [Reguła mocowania światła](../../src/world/mapAuditLayout.ts#L1133).
- Reguła `spawnInView` sprawdza promień na jednej wysokości względem przybliżonych brył oraz ogranicza kąt i odległość. Przed poprawką pomijała m.in. sylwetkę przy (−15.29, 0, 22.21). Test mapy używa dziewięciu promieni na sylwetkę i siatek GLB przy obu wejściowych punktach obserwacji. [Test widoczności audytu](../../src/world/mapAuditLayout.ts#L261), [warunki zgłoszenia](../../src/world/mapAuditLayout.ts#L818).

Rapier potwierdza przejście kapsuły gracza przez oba progi, obie rampy i oba biegi doków, oba biegi antresoli, schody obu odcinków pomostu, tunel i rampę H2. Zrzuty FPP, budżet GPU i próby skoków z ulepszeniami wymagają uruchomienia gry. Chromium w sesji audytu zwrócił `spawn EPERM`.

## Przegląd błędów (2026-12-04)

Pozycje podano w metrach `(x, y, z)`, przed poprawką. Drugi przegląd wykrył pominięte styki i pełne obrysy konstrukcji pod antresolą.

| Błąd | Pozycja | Poprawka |
|---|---|---|
| Dwanaście skrzyżowań belek antresoli miało zdublowane dolne lica. Cztery podłużnice kończyły się na `z = -42.5`, 50 cm poza granicą mapy i 80 cm za wewnętrznym licem ściany. | `(x ∈ {-29.4, -24, -18, -12.5}, 3.66, z ∈ {-41.3, -34, -27.6})`, końce `(x, 3.78, -42.5)`. | Rozdzielono poprzeczne belki na styczne odcinki między podłużnicami. Pełne obwiednie konstrukcji mieszczą się między wewnętrznymi licami ścian i pod pokładem. |
| Wsporniki dwóch lamp w snopach wchodziły 30 cm w dolne pasy kratownic, dublując dolne i boczne lica. | `(-12.8, 11, 0)`, `(1.7, 11, 24)`. | Wspornik zaczyna się na bocznym licu kratownicy i nadal dochodzi do zawiesia oprawy. |
| Poziome listwy ścienne nachodziły na siebie w czterech narożnikach na dwóch wysokościach. | `(±29.64, 4.6/8.4, ±41.64)`. | Listwy ścian północnej i południowej dochodzą do wewnętrznych bocznych lic listew ścian wschodniej i zachodniej. |
| Słupki balustrad miały spody współpłaszczyznowe z listwami podstawy, także na odsłoniętych krawędziach antresoli i pomostu. | Np. `(-28, 4.2, -26.9)`, `(-28, 4.2, -3.5)`, `(-12, 4.2, -27)`. | Słupki oparto na wierzchu podstawy 12 cm, zachowując dotychczasową wysokość poręczy i boczną kolizję. |

Nowy `run10Geometry.test.ts` mierzy odsłonięte wspólne spody brył i pełne obwiednie belek oraz sprawdza zgodność JSON z generatorem. Pomiary obróconych i skalowanych dekoracji oraz istniejące testy nie wykazały nowych przecięć modeli między sobą. Przejścia, spawny, podparcie naklejek, mocowania i `floorY` weryfikują dotychczasowe testy mapy; pozostają zielone. Audyt: **0 error / 0 warn**. Chromium nie uruchamiano; ręczny odbiór: `?scene=map-walk&map=run10&debug=1`, spód antresoli i wsporniki lamp w snopach.

## Przegląd wizualny (2026-12-04)

Przejrzano arkusze zrzutów `mapInspector --shots-only` (40 punktów × 4 kierunki) z `artifacts/map_scr_qa_before/run10`. Zrzuty z liczbami nie wykazały przenikania brył, wiszących obiektów, z-fightingu ani rozciągniętych szyldów. Jedna uwaga:

| Błąd | Pozycja | Poprawka |
|---|---|---|
| Prześwietlenie biura na antresoli: światło ogniska f11 (moc 67, promień 17) wisi 1,5 m pod sufitem 3-metrowego pomieszczenia, tworząc jasną plamę na suficie i wypłukując całe wnętrze. | `(-25, 5.7, -38.5)`, ujęcie `p036` (−25,5, 4,2, −34,5) | Moc światła f11 obniżona z 67 do 45 w `_run10Zones.mjs`; JSON przegenerowany. Zrzut po (hotspot od samego płomienia na suficie pozostaje): `artifacts/map_scr_qa_after/run10/run10_p036.jpg`. |

Otwarte (decyzja projektowa): hale H2/H4 w punktach `p005`, `p007`, `p028` są bardzo ciemne poza kręgami ognisk; nie zmieniano oświetlenia ogólnego.
