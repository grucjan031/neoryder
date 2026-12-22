# Dokument projektowy mapy `run5` — przychodnia Helixa Dynamics („Klinika na 61. piętrze”)

Status: **projekt zatwierdzony przez architekta (2026-11-26), wiąże wykonawców.** Mapa zastępuje `bulwar1` (klinika + targ + taras). Po uwadze Gracjana cały pokój to jedno miejsce: zamknięta, futurystyczna przychodnia korporacji Helixa Dynamics. Targ i taras znikają, a zestaw `bw_*` (lada, siedziska, skaner, boksy, leżanki, chłodziarki, portal windy) zostaje i dostaje rozwinięcie.

- Dane: `src/data/rooms/run5.json`, generator `tools/arenas/run/run5.mjs` + moduły `_run5Kit.mjs`, `_run5Rooms.mjs`, `_run5Dress.mjs` (podział jak w run3).
- Wzorzec jakości i techniki: [run3](run3.md) (§1.2 nauczki obowiązują w całości), [run1](run1.md), [kontrakt pokoi](../systems/rooms.md), [ADR 0006](../adr/0006-neon-noir.md).
- Pule: `src/data/sectors/bulwar.json` → `roomPools.combat` i `roomPools.elite` = `["run5"]` (obsada Helixy i `eliteGuarantee: helixGuard` bez zmian).

## 1. Idea miejsca

Bezpłatna przychodnia Helixy zajmuje całe 61. piętro wieży nad Bulwarem. Pacjent widzi rejestrację, aptekę-automat i sterylne gabinety. Im głębiej, tym mniej „bezpłatnie”: blok operacyjny wszczepia implanty, Zakład Kalibracji stroi Akordy do żywego kamertonu, a oddział regeneracji od wczoraj jest „kwarantanną”. Na końcu trasy czeka Atrium — dwukondygnacyjny ogród zimowy ze szklanymi ścianami na trzy strony, za którymi pada deszcz i żyje miasto: sunące pojazdy, migające światła wież, hologramy reklam. Wyjście to panoramiczna winda towarowa w północnym trzonie Atrium.

Jedna opowieść, jeden styl: **medycyna przyszłości korporacji, która leczy po to, żeby mieć klienta.** Wszędzie ten sam język form: kość słoniowa (laminat `mat_clinic_laminate`), szary winyl, szczotkowana stal, mleczne i przezroczyste szkło, zaokrąglone naroża, cienkie linie światła. Żadnych kramów, śmietników, pachołków, asfaltu, lampionów.

### 1.1. Przebudowa z grudnia 2026: „Ogród Helixy”

- Ściany i posadzki są teraz kością słoniową (`run5_wall`, `run5_floor`), a lamperia ma barwę oddziału: orzech w rejestracji, mięta w aptece, gabinetach i na bloku, granat w diagnostyce, fiolet w kalibracji, zieleń w regeneracji. Listwa mosiężna zamyka lamperię.
- Atrium jest ogrodem: w dwóch sadzawkach rosną **drzewa podwójnej helisy** (`run5_helix_tree`, 9,2 m, świecące szczeble i lampiony), zamiast rzeźb `bw_helix_sculpture`. Wszystkie donice to `run5_planter_a/b`; `greenery()` rozstawia je też w oddziałach, w wolnych miejscach z dala od przejść. Modele: `tools/blender/sets/run5_ogrod.py`.
- Elementy interaktywne: `sky-garden` (dźwignia pod galerią, x 7, z −8,2) zrywa wiszący ogród, który zostaje jako osłona; `scanner-overload` (rozdzielnia w diagnostyce) na 4 s razi prądem otoczenie skanera i odnawia się po 22 s; `pharmacy` (dozownik w aptece) wydaje jednorazowy zapas.

## 2. Układ

Metry świata. `+X` wschód, `+Z` południe (wejście), `−Z` północ (wyjście). Posadzka wszystkich pomieszczeń `y = 0`. Antresola Atrium `y = 4.4`. Granice posadzek i otworów na liczbach całkowitych. Obrys `X ∈ [−28, 28]`, `Z ∈ [−38, 34]` (56 × 72 m, 4032 m²).

```text
        X=-28            -10             10             28
 Z=-38  +====SZKŁO=======+==[TRZON WINDY, EXIT]==+====SZKŁO====+
        S                 taras widokowy y=4.4                 S
        Z   G8  ATRIUM „OGRÓD HELIXY”   56 × 30, H = 10        Z
        K   rzeźba-helisa   kładka y=4.4   rzeźba-helisa       K
        Ł   rampa                |                    rampa    Ł
        O   ==== galeria południowa y=4.4 (Z -12..-8) ======== O
 Z= -8  +------D---------+-------D-------+---------D-----------+
        | G6 KALIBRACJA  D G5  BLOK      D G7 REGENERACJA      |
        |    AKORDU      |  OPERACYJNY   |   („KWARANTANNA”)   |
 Z=  6  +------D---------+   20 × 28     +---------D-----------+
        | G4 DIAGNOSTYKA D   H = 6.4     D                     |
        |    OBRAZOWA    |               | G3 GABINETY         |
 Z= 20  +------D---------+-------D-------+    ZABIEGOWE        |
        | G2 APTEKA      D G1 REJESTRA-  D    18 × 28          |
        |  I CHŁODNIA    |    CJA        |                     |
 Z= 34  +----------------+-----[ENTRY]---+---------------------+
```

| ID  | Pomieszczenie                         | X       | Z      | Wymiary           | Strop | Paleta świateł (ADR 0006)                       | Rozpoznanie w sekundę                                                                  |
| --- | ------------------------------------- | ------- | ------ | ----------------- | ----- | ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| G1  | Rejestracja i poczekalnia             | −10…10  | 20…34  | 20 × 14           | 4.8   | ciepła biel + błękit Helixy                     | lada, rzędy siedzisk, skaner wejściowy, hologram znaku Helixy, tablica numerków        |
| G2  | Apteka automatyczna i chłodnia próbek | −28…−10 | 20…34  | 18 × 14           | 4.8   | zieleń + błękit                                 | ściana dozowników z zielonym krzyżem, chłodziarki za szkłem                            |
| G3  | Gabinety zabiegowe                    | 10…28   | 6…34   | 18 × 28           | 4.8   | ciepła biel + zieleń                            | dwa rzędy boksów ze szkła, leżanki, numery boksów, wózki                               |
| G4  | Diagnostyka obrazowa                  | −28…−10 | 6…20   | 18 × 14           | 4.8   | królewski błękit                                | wielki pierścień skanera, ekrany ze skanami, przyciemnione światło                     |
| G5  | Blok operacyjny                       | −10…10  | −8…20  | 20 × 28           | 6.4   | ciepła biel (najjaśniejsze miejsce) + błękit    | dwa stoły pod robotami chirurgicznymi, lampy, myjnia, szklana przegroda                |
| G6  | Zakład Kalibracji Akordu              | −28…−10 | −8…6   | 18 × 14           | 4.8   | fiolet + błękit                                 | pusta kołyska kamertonu w centrum, wokół fotele kalibracyjne z obręczami               |
| G7  | Oddział regeneracji („kwarantanna”)   | 10…28   | −8…6   | 18 × 14           | 4.8   | zieleń + bursztyn                               | szereg szklanych kapsuł z zieloną poświatą, bursztynowe taśmy i plomby                 |
| G8  | Atrium „Ogród Helixy” (największe)    | −28…28  | −38…−8 | 56 × 30 (1680 m²) | 10    | błękit + fiolet + ciepła biel, za szkłem miasto | szklane ściany na 3 strony, dwie rzeźby podwójnej helisy, zieleń w donicach, antresola |

### 2.1. Przejścia

Każde przejście: światło 4,0 × 3,4 m, portal `bw_door_portal` (kolidery ościeży i nadproża poza światłem), nad nim szyld pomieszczenia docelowego.

| Połączenie | Otwór                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------- |
| ENTRY → G1 | Z = 34, X −2…2 (drzwi `entry` w (0, 1.5, 34.5)), za progiem `bw_entry_scanner`                |
| G1 ↔ G2    | X = −10, Z 25…29                                                                              |
| G1 ↔ G3    | X = 10, Z 25…29                                                                               |
| G1 ↔ G5    | Z = 20, X −2…2                                                                                |
| G2 ↔ G4    | Z = 20, X −21…−17                                                                             |
| G4 ↔ G5    | X = −10, Z 11…15                                                                              |
| G4 ↔ G6    | Z = 6, X −21…−17                                                                              |
| G3 ↔ G5    | X = 10, Z 11…15                                                                               |
| G3 ↔ G7    | Z = 6, X 17…21                                                                                |
| G6 ↔ G5    | X = −10, Z −3…1                                                                               |
| G7 ↔ G5    | X = 10, Z −3…1                                                                                |
| G6 ↔ G8    | Z = −8, X −21…−17                                                                             |
| G5 ↔ G8    | Z = −8, X −2…2                                                                                |
| G7 ↔ G8    | Z = −8, X 17…21                                                                               |
| G8 → EXIT  | trzon windy X −4…4, Z −38…−35; drzwi `exit` w (0, 1.5, −38.5), portal `bw_freight_lift_frame` |

Trzy niezależne trasy na północ (zachód: G2→G4→G6, środek: G5, wschód: G3→G7) i poprzeczki przez G5. Żadnego ślepego pomieszczenia.

### 2.2. Atrium G8 — pion, szkło i miasto

- **Antresola `y = 4.4`** (płyta 0,3 m, spód 4,1 m nad posadzką): galeria południowa X −28…28, Z −12…−8; kładka X −2…2, Z −31…−12; taras widokowy X −12…12, Z −35…−31 (przed szkłem, po bokach trzonu windy).
- **Cztery rampy** (czysty obrót osiowy, ≤ 26,6°, szer. 3 m): z galerii wzdłuż ścian bocznych, X −27,5…−24,5 i 24,5…27,5, od Z −12 (4,4) do Z −22 (0); z końców tarasu widokowego wzdłuż Z −34,5…−31,5, od X ∓12 (4,4) do X ∓22 (0). Górna pętla galeria → kładka → taras i cztery zejścia.
- Balustrady `bw_glass_balustrade` z ciągłą kolizją, przerwy tylko na wejścia ramp. Słupy stalowe pod kładką i tarasem; na posadzce pod kładką wolny przejazd wschód–zachód.
- **Szklane ściany:** północ Z = −38 dla X −28…−4 i 4…28; zachód X = −28 i wschód X = 28 dla Z −38…−10. Cokół pełny 0…0,5 m, wyżej blok `glass_clear` z kolizją na całą wysokość do stropu oraz ramy `bw_curtain_wall_frame` (moduł 4 × 5 m, dwa piętra modułów). Pas Z −10…−8 ścian bocznych pełny (filar).
- **Miasto za szkłem (ma żyć):** profil pogody z deszczem i włączoną panoramą (pojazdy, beacony, hologramy reklam animuje `Panorama`), `panoramaDropM: 61` (jesteśmy wysoko: dachy poniżej linii wzroku, dalsze wieże nad nią). Na zewnątrz, poza obrysem, bliski plan z brył (jak fasady w `bulwar1`): gzyms serwisowy 2 m pod szkłem z rytmem małych lamp bursztynowych, 5–7 sąsiednich wież w odległości 14–45 m o różnych wysokościach (materiał `facade`, okna z atlasu), na nich 6–8 szyldów `kind: "holo"` i `neon` z `flicker` w różnych okresach, wiadukt z `rail_maglev_car` poniżej linii wzroku, `drip` na krawędzi gzymsu. Z każdego miejsca posadzki Atrium w kadrze na północ mają być widoczne jednocześnie: krople deszczu, co najmniej dwa ruchome lub migające elementy i sylwety wież.
- Całe wnętrze pod `rainShelters` (zero kropli w środku); na zewnątrz szkła pada.
- Strop Atrium: płyty `ceiling: true`, podciągi stalowe, oprawy `bw_ceiling_panel` na podciągach.

### 2.3. Walka

- Osłony pełne: lady, dozowniki, chłodziarki, cokoły boksów, kolumny skanera i robotów, donice, cokoły rzeźb, kapsuły. Osłony niskie: siedziska, wózki, stoły. W promieniu 4 m od środka każdego pomieszczenia jest osłona lub element pionowy; żadnego pustego kwadratu > 8 m (test jak w run3).
- G3: korytarz między rzędami boksów daje oś 20 m, przecinki co boks, szkło boksu ma kolizję na całą wysokość (decyzja z `bulwar1` §5.1 obowiązuje).
- G5: szklana przegroda dzieli salę na dwie zatoki operacyjne i strefę myjni; dwa przejścia w przegrodzie ≥ 3 m.
- G8: gra pionem (antresola nad posadzką), donice i cokoły łamią długie osie; kładka daje kąt na całe atrium, ale jest odsłonięta z obu galerii.
- **Zagrożenia:** `electric_field` 3 × 2 m z cyklem przy pierścieniu skanera w G4 (pas `floor_hazard`), `electric_field` 3 × 2 m z cyklem przy kołysce kamertonu w G6, po jednej `explosive_barrel` w G2 (magazynek) i G8 (zaplecze przy rampie wschodniej). Obok każdego pola ≥ 3 m wolnego przejścia.
- **Spawny:** 18 punktów. G1: 1, G2: 2, G3: 3, G4: 2, G5: 2, G6: 2, G7: 2, G8: 2 na posadzce + 2 na antresoli (`y = 4.4`). Każdy w kieszeni za pełną osłoną, metr wolnego wokół. `minSpawnDistance: 10`, `spawnRing: { minM: 10, maxM: 24 }`, `maxAlive: 10`. Start gracza (0, 0, 31).

## 3. Fundamenty

### 3.1. Kod i dane (mało)

| ID   | Zmiana                                                                                                                                                                                                                                                                                                                                                                                                                     | Pliki                                                                                                                                   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| F-01 | Profil pogody `helixaClinic`: deszcz jak `bulwarNightMarket` (bez błyskawic), `panoramaEnabled: true`, mgła `density 0.002`, `strength 0.1`, `dust.density 0`, `surface { gloss 0.6, reflections 0.78, puddles 0 }`, `lighting { hemiIntensity 4.0, keyIntensity 1.6 }`, `sky.horizonColor "#2b1f3d"`, `ambience`: `rain 0.12`, `generator 0.08`. Stary `bulwarNightMarket` usunąć, jeśli nic poza `bulwar1` go nie używa. | `src/data/weather/helixaClinic.json` + miejsca, które wyliczają profile (testy, selektor sceny pogody)                                  |
| F-02 | Trzy materiały powierzchni (wzorzec: F-03 w run3): `med_resin_floor` (`scale 0.4, roughness 0.2, metalness 0.1, bump 0.2, wetness 0.6, tint "#56627a"`), `med_wall_panel` (`scale 0.5, roughness 0.4, metalness 0.15, bump 0.25, wetness 0.1, tint "#5a667c"`), `med_atrium_terrazzo` (`scale 0.3, roughness 0.18, metalness 0.12, bump 0.15, wetness 0.7, tint "#3a4458"`) + wersje komiksowe.                            | `arenaMaterials.json`, `urbanMaterials.ts`, `surfaceTextures.ts`, `comicSurfaces.ts`, `dressingSchema.ts` (`BLOCK_MATERIALS`), tekstury |
| F-03 | Nowe modele `bw_*` w listach audytu: `WALL_FIXTURES` (`bw_door_portal`, `bw_curtain_wall_frame`, `bw_pharmacy_dispenser`), `PASSAGE_FIXTURES` (`bw_door_portal`, `bw_entry_scanner`, `bw_freight_lift_frame` jeśli potrzeba), `CEILING_FIXTURES` (`bw_ceiling_panel`).                                                                                                                                                     | `src/world/mapAudit.ts`                                                                                                                 |

Prefiks `bw_` jest już zarejestrowany. Żadnych innych zmian silnika; pomysły wykraczające poza to trafiają do `docs/backlog.md`.

### 3.2. Modele Blender — zestaw `tools/blender/sets/bulwar_clinic.py`

Zostają bez zmian: `bw_reception_counter`, `bw_waiting_seats`, `bw_entry_scanner`, `bw_treatment_screen`, `bw_treatment_bed`, `bw_sample_fridge`, `bw_freight_lift_frame`. Nowe (X × Y × Z w metrach, przód +Z, środek podstawy w Y = 0, materiały zestawu: `mat_clinic_laminate` kość słoniowa, `mat_clinic_vinyl`, `mat_clinic_glass`, stal `STEEL`/`ALLOY`, `DARK`, `RUBBER`; światło tylko `mat_light_panel` dla dużych białych płaszczyzn i `mat_neon_green|blue|violet|amber` dla cienkich akcentów; zakaz czerwieni, cyanu, magenty):

| ID                      | Obwiednia        | Bryła (co ma być widać z 5 m)                                                                                                                                                                                                                                                                                                                               | Kolizja w mapie            |
| ----------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `bw_door_portal`        | 4,6 × 3,7 × 0,6  | Portal drzwi przesuwnych: dwa zaokrąglone ościeża z kości słoniowej szer. 0,3, mleczne skrzydła schowane do połowy w kieszeniach (wystają po 0,25 m w światło ościeża poza przejściem 4,0), nadproże 0,3 z cienką linią światła `mat_light_panel` od spodu i pustą tabliczką 1,6 × 0,3 na froncie i tyle, stalowy próg płaski. Światło przejścia 4,0 × 3,4. | ościeża + nadproże         |
| `bw_curtain_wall_frame` | 4,0 × 5,0 × 0,3  | Rama przeszklenia bez szyb: dwa smukłe słupki 0,1 na krawędziach (połówki, sąsiednie moduły dają pełny słupek), rygle poziome na 0 i 5,0 (połówki) oraz na 2,5, stalowe nakładki, od wewnątrz cienka listwa `ALLOY`.                                                                                                                                        | brak (koliduje blok szkła) |
| `bw_glass_balustrade`   | 4,0 × 1,1 × 0,12 | Tafla `mat_clinic_glass` 1,0 m w stalowych stopkach, pochwyt stalowy okrągły, dolna listwa.                                                                                                                                                                                                                                                                 | pełna                      |
| `bw_ceiling_panel`      | 2,4 × 0,3 × 1,2  | Oprawa sufitowa: płytka rama kości słoniowej, dyfuzor `mat_light_panel`, cztery krótkie zawiesia u góry stykające się ze stropem.                                                                                                                                                                                                                           | brak                       |
| `bw_operating_table`    | 0,9 × 1,0 × 2,2  | Stół operacyjny na kolumnie teleskopowej: segmentowy blat winylowy (głowa, tułów, nogi pod lekkim kątem), stopa na kółkach, boczne szyny, podłokietnik odchylony.                                                                                                                                                                                           | pełna                      |
| `bw_surgical_robot`     | 2,4 × 2,9 × 1,6  | Kolumna z kości słoniowej na ciężkiej stopie, z niej cztery przegubowe ramiona (3 segmenty, widoczne przeguby stalowe) sięgające nad stół po stronie +Z, końcówki narzędzi, głowica lampy operacyjnej (krąg `mat_light_panel` ⌀ 0,7) na piątym ramieniu, błękitna linia statusu na kolumnie.                                                                | kolumna 1,0 × 2,9 × 1,0    |
| `bw_resonance_scanner`  | 2,8 × 2,5 × 3,4  | Skaner rezonansowy: gruby pierścień-gantry ⌀ zewn. 2,4 / otwór 1,1 (toroid w obudowie z kości słoniowej, fazowane krawędzie), wewnątrz otworu cienki pierścień `mat_neon_blue`, wysuwany stół pacjenta na szynie wzdłuż Z, panel sterowania z boku, kratki wentylacji.                                                                                      | pełna                      |
| `bw_regen_pod`          | 1,3 × 2,5 × 1,3  | Kapsuła regeneracyjna: cokół z kości słoniowej 0,5, szklany cylinder (`mat_clinic_glass`) 1,6, kopuła-pokrywa, wewnątrz pionowe leże i zielona poświata (`mat_neon_green` cienkie pierścienie na dole i górze), wiązka węży z tyłu, mały ekran statusu.                                                                                                     | pełna                      |
| `bw_regen_pod_open`     | 1,3 × 2,5 × 1,6  | Ta sama kapsuła, szklana połowa odsunięta w bok, wnętrze puste, pasy rozpięte, pierścienie zgaszone (ciemne), odłączone węże.                                                                                                                                                                                                                               | pełna                      |
| `bw_calibration_chair`  | 1,1 × 2,2 × 2,0  | Fotel półleżący na kolumnie, winylowe poduchy, podłokietniki z obejmami na nadgarstki (otwarte), nad zagłówkiem obręcz kalibracyjna na wysięgniku (pierścień ⌀ 0,5 z `mat_neon_violet`), z tyłu wiązka kabli do podłogi.                                                                                                                                    | pełna                      |
| `bw_kamerton_cradle`    | 2,6 × 3,3 × 2,6  | Kołyska kamertonu (centrum fabuły, pusta): okrągły podest ⌀ 2,6 ze stopniem, trzy łukowe pylony schodzące się nad środkiem w koronę z pierścieniem `mat_neon_violet`, w środku pionowe leże z rozpiętymi pasami, wokół podstawy pierścień portów z kablami do podłogi, tabliczka-ramka na froncie (pusta, pod teksturę `med_plaque_k112`).                  | pełna                      |
| `bw_pharmacy_dispenser` | 2,4 × 2,4 × 0,9  | Automat apteczny: korpus kości słoniowej, u góry szklane okno z półkami kapsuł i ramieniem podajnika, niżej rząd szuflad wydawczych, ekran, zielony krzyż równoramienny (`mat_neon_green`, cienki) na fryzie.                                                                                                                                               | pełna                      |
| `bw_implant_showcase`   | 1,0 × 2,1 × 1,0  | Gablota: cokół z podświetleniem `mat_light_panel`, szklany klosz, w środku proteza przedramienia z dłonią na stojaku (stal + ciemne przeguby, czytelne palce).                                                                                                                                                                                              | pełna                      |
| `bw_lab_analyzer_bench` | 2,4 × 1,5 × 0,8  | Stół laboratoryjny: blat, analizator z karuzelą próbówek pod szklaną pokrywą, mikroskop, stojak fiolek, szuflady.                                                                                                                                                                                                                                           | pełna                      |
| `bw_med_cart`           | 0,6 × 1,0 × 0,9  | Wózek zabiegowy: trzy szuflady, blat z rantem, uchwyt, kółka, stojak kroplówki z workiem.                                                                                                                                                                                                                                                                   | pełna                      |
| `bw_info_totem`         | 0,8 × 2,2 × 0,3  | Totem informacyjny: smukła płyta kości słoniowej, ekran (pod teksturę), cokół, błękitna linia.                                                                                                                                                                                                                                                              | pełna                      |
| `bw_planter_bio`        | 2,4 × 1,9 × 2,4  | Donica-ławka: owalna misa z kości słoniowej z siedziskiem winylowym po obwodzie, w środku low-poly zieleń (paprocie z płaskich liści, jeden krzew) w stonowanej zieleni, cienki pierścień światła pod siedziskiem.                                                                                                                                          | pełna do 0,9 m             |
| `bw_helix_sculpture`    | 3,0 × 8,0 × 3,0  | Rzeźba-znak firmy: okrągły cokół 0,9 m z kości słoniowej, z niego dwie splecione wstęgi podwójnej helisy ze szczotkowanej stali (2 pełne skręty), szczeble-łączniki co ok. 0,45 m z naprzemiennymi kulkami `mat_neon_blue` i `mat_light_panel`, smukły maszt w osi.                                                                                         | cokół ⌀ 3,0 × 0,9 + maszt  |

Każdy model: podgląd z trzech stron do `tools/blender/previews/bulwar/`, wpis w `docs/assets.md`, pomiar w `src/data/render/mapModelBounds.json`, przypadek w `tests/unit/bulwarModels.test.ts`.

### 3.3. Tekstury — zestaw `med` (Codex, potok jak `tools/textures/run3.py`)

Paleta: kość słoniowa `#e6e3d2`, grafit `#2a3344`, błękit Helixy `#273cc0` / `#3d7bff`, zieleń `#6dff4a`, bursztyn `#ffae1a`, fiolet `#8a5cff`, ciepła biel `#fff1d6`. Zakaz czerwieni, cyanu, turkusu, magenty i różu (audyt `forbiddenColor`). Krzyż medyczny zawsze **zielony**.

| ID                                                                                                                                                                                                      | Kategoria / rozmiar   | Treść                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `med_resin_floor`                                                                                                                                                                                       | surfaces 1024²        | Bezspoinowa żywica szpitalna, chłodny szaro-niebieski, delikatne wtopione kruszywo, wąskie dylatacje.                                                                                                                                                                                     |
| `med_wall_panel`                                                                                                                                                                                        | surfaces 1024²        | Panele ścienne lakierowane, poziome fugi cieniowe, wąska listwa odbojowa ze stali.                                                                                                                                                                                                        |
| `med_atrium_terrazzo`                                                                                                                                                                                   | surfaces 1024²        | Ciemne polerowane lastryko, grafit z jasnymi okruchami i cienkimi mosiężnymi liniami siatki.                                                                                                                                                                                              |
| `komiks_med_*` (3)                                                                                                                                                                                      | komiks/surfaces 1024² | Wersje komiksowe trzech powyższych.                                                                                                                                                                                                                                                       |
| `med_sign_rejestracja`, `med_sign_apteka`, `med_sign_zabiegowe`, `med_sign_diagnostyka`, `med_sign_blok_operacyjny`, `med_sign_kalibracja`, `med_sign_regeneracja`, `med_sign_atrium`, `med_sign_winda` | signs 512×256         | Szyldy drogowskazowe jednego systemu: piktogram po lewej, napis wersalikami, cienka ramka; tekst odpowiednio: REJESTRACJA, APTEKA 24H, GABINETY ZABIEGOWE, DIAGNOSTYKA, BLOK OPERACYJNY, KALIBRACJA AKORDU, REGENERACJA, ATRIUM, WINDA. Jasne znaki na przezroczystym tle (barwi `tint`). |
| `med_screen_vitals`                                                                                                                                                                                     | decals 1024×512       | Monitor parametrów życiowych: krzywe zielona, bursztynowa, błękitna, liczby.                                                                                                                                                                                                              |
| `med_screen_scan`                                                                                                                                                                                       | decals 512×1024       | Skan sylwetki z podświetlonym implantem przy skroni, błękit i fiolet.                                                                                                                                                                                                                     |
| `med_poster_helixa_care`                                                                                                                                                                                | decals 512×768        | Plakat firmowy: uśmiechnięta sylwetka w kitlu, hasło „HELIXA DYNAMICS — TWOJE ZDROWIE. NASZ KONTRAKT.”                                                                                                                                                                                    |
| `med_floor_helix_logo`                                                                                                                                                                                  | decals 1024²          | Okrągła inkrustacja posadzki Atrium: podwójna helisa w pierścieniu, mosiądz i błękit, przezroczyste tło.                                                                                                                                                                                  |
| `med_floor_cross`                                                                                                                                                                                       | decals 512²           | Zielony krzyż równoramienny w okręgu, znak posadzkowy.                                                                                                                                                                                                                                    |
| `med_floor_wayline`                                                                                                                                                                                     | decals 1024×128       | Cztery równoległe pasy prowadzące (zieleń, błękit, bursztyn, fiolet) z lekkim przetarciem.                                                                                                                                                                                                |
| `med_quarantine_tape`                                                                                                                                                                                   | decals 1024×128       | Bursztynowo-grafitowa taśma „KWARANTANNA — STREFA ZAMKNIĘTA”.                                                                                                                                                                                                                             |

### 3.4. Easter eggi (12)

Każdy to osobna tekstura (decal ścienny, etykieta lub ekran) umieszczona tam, gdzie gracz ją znajdzie, ale nie w osi pierwszego spojrzenia. Teksty po polsku, dokładnie jak niżej.

| Nr  | ID                                       | Gdzie                           | Treść                                                                                                                               | Nawiązanie                                      |
| --- | ---------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1   | `med_screen_queue_404` (decals 1024×512) | G1, tablica nad ladą            | „NUMEREK 404 — PACJENTA NIE ZNALEZIONO” + lista „A017 → GAB. 3”, „B042 → GAB. 42”                                                   | motyw gry (sieć), 42                            |
| 2   | `med_poster_akord_free` (decals 512×768) | G1, ściana przy siedziskach     | „AKORD ZA DARMO*” i drobnym drukiem „*W ZAMIAN ZA 25 LAT KONTRAKTU Z KUROGANE ARMS”                                                 | fabuła M07                                      |
| 3   | `med_card_tymon` (decals 512×512)        | G1, blat lady (leży płasko)     | karta pacjenta: „TYMON — AKORD: WSZCZEPIONY — RATA: ZALEGŁA” i odręczny dopisek „Wy macie ideały. Ja miałem ratę.”                  | fabuła M09, brat Miry                           |
| 4   | `med_poster_pills` (decals 512×768)      | G2, obok dozownika              | dwie kapsułki na dłoniach: niebieska i bursztynowa; „NIEBIESKA CZY BURSZTYNOWA?” i drobno „CZERWONE WYCOFANO — KOLOR ZAREZERWOWANY” | popkultura + żart z zasady kolorów gry          |
| 5   | `med_note_pin_1234` (decals 256×256)     | G2, drzwi chłodni               | karteczka: „PIN DO CHŁODNI: 1234 (IT: NIE ZMIENIAĆ NA 0451!)”                                                                       | lustrzane odbicie karteczki z run3, klasyk gier |
| 6   | `med_eye_chart` (decals 512×768)         | G4, ściana                      | tablica okulistyczna, litery w rzędach malejąco układają się w „O / BU / DŹS / IĘRY / DERZE” (OBUDŹ SIĘ, RYDERZE)                   | popkultura, tytuł gry                           |
| 7   | `med_label_mug_lind` (decals 256×256)    | G5, blat myjni                  | kubek: „NAJLEPSZA SZEFOWA (ANKIETA BYŁA OBOWIĄZKOWA)”, podpis „dr A. Lind”                                                          | fabuła, dr Agata Lind                           |
| 8   | `med_plaque_scratch` (decals 512×256)    | G5, przy gablocie z protezą     | tabliczka: „TO TYLKO DRAŚNIĘCIE. — dział protetyki”                                                                                 | popkultura                                      |
| 9   | `med_plaque_k112` (decals 512×256)       | G6, front kołyski               | „KAMERTON K-112 — STATUS: PRZENIESIONA — NIE ODŁĄCZAĆ”                                                                              | fabuła, Ida                                     |
| 10  | `med_scratch_ida` (decals 512×256)       | G6, nisko na ścianie za kołyską | wydrapane w lakierze: „IDA TU BYŁA” i cztery pęczki kresek (cztery lata)                                                            | fabuła, Ida                                     |
| 11  | `med_nameplate_wolan` (decals 512×256)   | G7, przy drzwiach               | wizytówka „dr H. WOLAN — METODA KOPIOWANIA WZORCA” przekreślona taśmą z napisem „ZWOLNIONA”                                         | fabuła, dr Helena Wolan                         |
| 12  | `med_plaque_donor` (decals 512×256)      | G8, cokół zachodniej rzeźby     | mosiężna tabliczka: „DAWCA ROKU: STAŻYSTA KOWALSKI (MIMOWOLNIE)”                                                                    | ciąg dalszy stażysty z szafki nr 13 w run3      |

## 4. Wyposażenie pomieszczeń

Nauczki run3 §1.2 wiążą: zero `cone: true`, zero `city_street_lamp` i `city_lantern_string` we wnętrzu, duże białe płaszczyzny tylko `light_panel`, hologram `kind: "holo"` wewnątrz tylko jeden (znak Helixy w G1) plus te za szkłem. Każde źródło `lights[]` siedzi na widocznej oprawie i ma `floorY`. Szyldy i ekrany mają podłoże (test mocowań jak `run3Mounts`).

- **G1.** Lada z dwóch `bw_reception_counter` w narożnik, za nią `wh_wall_terminal` i tablica numerków (EE1). Cztery rzędy `bw_waiting_seats` po dwa, `bw_info_totem` przy wejściu, dwa `city_vending`, `bw_planter_bio`. Posadzka `med_resin_floor` z `med_floor_wayline` od wejścia do wszystkich drzwi. Plakaty: firmowy i EE2.
- **G2.** Ściana z czterech `bw_pharmacy_dispenser`, lada wydawcza, za szklaną przegrodą chłodnia: sześć `bw_sample_fridge` w dwóch rzędach, próg `tread_plate`, błękitna poświata. `bw_lab_analyzer_bench` × 2. Magazynek z regałem i beczką. EE4, EE5.
- **G3.** Osiem boksów (2 × 4) z `bw_treatment_screen` w U, w każdym `bw_treatment_bed`, `bw_med_cart`, lampka; numery boksów zielonymi segmentami jak w `bulwar1`. Na końcu stanowisko pielęgniarskie z ladą i ekranem `med_screen_vitals`. `bw_waiting_seats` przy ścianie.
- **G4.** `bw_resonance_scanner` w osi sali za szklaną przegrodą sterowni, konsola z dwoma ekranami `med_screen_scan`, `bw_lab_analyzer_bench`, przyciemnione światło, pole elektryczne przy pierścieniu. EE6.
- **G5.** Dwie zatoki: w każdej `bw_operating_table` + `bw_surgical_robot`, `bw_med_cart` × 2, monitor. Strefa myjni przy południowych drzwiach (blat, umywalki z brył, EE7). `bw_implant_showcase` × 3 przy ścianie zachodniej (EE8). Najjaśniejsze pomieszczenie.
- **G6.** `bw_kamerton_cradle` w centrum na okrągłym pasie posadzki, sześć `bw_calibration_chair` promieniście, zwróconych do kołyski, szafy sterowania (można `lab_cryo_server_rack`), wiązki kabli po posadzce pod osłonami. Pole elektryczne przy kołysce. EE9, EE10.
- **G7.** Dwa rzędy po cztery kapsuły: sześć `bw_regen_pod`, dwie `bw_regen_pod_open`. Taśmy `med_quarantine_tape` na posadzce i w poprzek jednego wejścia do rzędu (decal, bez kolizji), przewrócony `bw_med_cart` (obrót bryły), stanowisko nadzoru z `med_screen_vitals`. EE11.
- **G8.** Posadzka `med_atrium_terrazzo`, w osi `med_floor_helix_logo` (⌀ 8 m). Dwie `bw_helix_sculpture` w (±14, −23). Osiem `bw_planter_bio`, cztery `bw_implant_showcase` jako galeria produktów, `bw_info_totem` × 2, kawiarenka przy galerii (lada, `city_vending`). Na antresoli siedziska zwrócone do szkła. EE12. Światło: chłodne oprawy na podciągach, błękitne i fioletowe akcenty przy rzeźbach, a głównym „obrazem” jest miasto za szkłem.

### 4.1. Personel medyczny Kurogane

Sześciu neutralnych naukowców pracuje w trzech salach. Wszystkie punkty leżą na posadzce (`y = 0`), a współrzędne w tabeli podano jako `(x, z)`.

| Pomieszczenie | Stanowiska naukowców | Kryjówki |
|---|---|---|
| G3 — Gabinety zabiegowe | Przy leżankach `(16.25, 10.25)` i `(21.75, 22.25)` | `(11.25, 9.25)`, `(26.75, 15.25)`, `(24.25, 25.25)`, `(12.25, 31.75)` |
| G4 — Diagnostyka obrazowa | Przy skanerze `(-21.25, 15.25)` i analizatorze `(-13.75, 16.75)` | `(-26.75, 18.75)`, `(-25.75, 9.75)`, `(-12.25, 7.75)`, `(-22.25, 17.75)` |
| G5 — Blok operacyjny | Przy stołach operacyjnych `(-4.75, 5.25)` i `(2.75, 11.75)` | `(-8.25, -6.25)`, `(8.25, -5.75)`, `(-8.25, 17.75)`, `(7.75, 17.75)` |

## 5. Kryteria akceptacji

1. `node tools/levels/mapAudit.mjs run5` → **`run5: 0 error, 0 warn`**; wpis `"run5": 0` w `tests/unit/mapAudit.baseline.json`; `npm run check` i `npm run e2e` zielone, bez 404.
2. Test `tests/unit/run5Navigation.test.ts`: start → wyjście; start → każdy z 18 spawnów; osiągalne wszystkie 8 pomieszczeń; górna pętla galeria → kładka → taras na `y ≥ 4.4` bez schodzenia; kapsuła gracza mieści się na starcie i spawnach; brak pustego kwadratu > 8 m. Test mocowań `run5Mounts.test.ts` jak `run3Mounts`.
3. Nigdzie w repo (poza historią git i `graphify-out/`) nie zostaje identyfikator `bulwar1`; nie ma kramów, targu ani tarasu.
4. `node tools/screens/mapAudit.mjs run5 --tag after`: komplet PNG bez błędów konsoli; `renderInfo.calls ≤ 800` w każdym kadrze na medium 1920 × 1080.
5. Osiem niepodpisanych kadrów FPP: każde pomieszczenie rozpoznawalne w sekundę po wyposażeniu i barwie. W kadrze z Atrium widać miasto, deszcz i ruch za szkłem.
6. **Bramka architekta: ocena ≥ 7/10** wg rubryki (spójność stylu, rozpoznawalność pomieszczeń, widok na miasto, gęstość detalu, czytelność walki, światło, easter eggi, technika). Poniżej — lista poprawek i kolejna runda.

## Przegląd błędów (2026-12-03)

Pozycje podano w metrach, w kolejności `(x, y, z)`. Dla powtarzanych elementów zapis `±` oznacza oba odbicia.

| Błąd | Pozycja | Poprawka |
| --- | --- | --- |
| Spawn rejestracji 7,52 m od startu | `(-7.5, 0, 30.4)` | Przeniesiono na `(-9, 0, 24.5)`, a istniejący słup z monitorem przesunięto z `(-3, 2.4, 25)` na `(-3.3, 2.4, 28.6)`. |
| Spawny widoczne od startu przy otwartych przejściach | `(-14.5, 0, 23.3)`, `(-25, 0, 17.6)` | Przesunięto za ościeża na `(-12.1, 0, 22.55)` i `(-25, 0, 18.3)`. |
| Migotanie na styku stopki z obudową monitora | `(17.7, 1.51, 32.11)`, `(20.3, 1.51, 32.11)`, `(-12, 1.18, 2.51)`, `(22, 1.32, -6.93)`, `(14, 1.35, -21.30)`, `(-19, 1.46, 0.35)`, `(-5, 2.22, 21.95)`, `(-14, 1.46, -21.30)`, `(-3.7, 1.94, 1.87)`, `(4, 1.94, 8.07)` oraz `(12.95 lub 25.05, 1.1, -4.91/-2.03/0.97/3.97)` | Węższa stopka kończy się pod obudową. |
| Pokrywające się lica słupków i cokołów przegród | `(-9.65, 0.25, 6.9)`, `(-5/-1.5/1.5/5, 0.25, 7)`, `(9.65, 0.25, 6.9)`, `(-8.5/-3.5/3.5, 0.25, 15.8)`, `(8.45, 0.25, 15.7)` | Cokoły mieszczą się między słupkami. Szkło zachodzi tylko na ościeże. |
| Nakładające się nadruki posadzki G1–G3 | G1 `(0, .0122, 27.225)`, `(0, .0123, 26.975)`. G2 `(-17.675, .0121, 26.875)`, `(-17.925, .0121, 23.125)`, `(-18.875, .0121, 22.875)`. G3 `(11.075, .0121, 26.875)`, `(11.325, .0121, 25.725)`, `(18.875, .0121, 25.475)`, `(18.875, .0121, 13)` | Rozdzielono przecinające się nadruki warstwami co 2,5 mm. Podział długich pasów na odcinki do 4 m ogranicza rozciąganie nadruku. |
| Nakładające się nadruki posadzki G4–G5 | G4 `(-19.125, .0121, 16.125)`, `(-20.875, .0121, 15.875)`, `(-20.875, .0121, 9.125)`, `(-19.125, .0121, 8.875)`, `(-18.875, .0123, 16.125)`, `(-15.125, .0122, 15.875)`, `(-14.875, .0121, 13.125)`. G5 `(-.125, .0121, 10.125)`, `(-3.075, .0121, 9.875)`, `(-3.075, .0121, 6.125)`, `(-.125, .0121, 5.875)`, `(-.125, .0123, 13.125)`, `(-.125, .0122, 12.875)`, `(.125, .0123, 13.125)`, `(.125, .0123, 12.875)`, `(-.125, .0122, -.875)`, `(-.125, .0123, -1.125)`, `(.125, .0121, 0)`, `(7.875, .0121, -.125)`, `(8.125, .0121, -.875)` | Zachowano trasy oznaczeń, rozdzielając przecinające się warstwy o 2,5 mm. |
| Nakładanie pasów, logo i taśmy G6–G7 | G6 `(-19.125, .0121, 5.375)`, `(-20.875, .0121, 5.125)`, `(-20.875, .0121, -6.875)`, `(-19.125, .0121, -7.125)`, `(-16.675, .0121, -1.125)`, `(-20.875, .0123, -3.8)`, `(-16.925, .0122, -3.675)`, `(-21, .0125, .2625)`, `(-21, .0126, -2.1375)`, `(-16.7, .0126, -1)`, `(-16.825, .0125, -2.2)`. G7 `(17.875, .0121, -.875)`, `(18.125, .0121, 4.875)`, `(18.875, .0122, 5.125)`, `(17.875, .0122, -1.125)`, `(18.125, .0122, -6.875)`, `(18.875, .0121, -7.125)`, `(18, .0121, 4.6)`, `(18.5, .0120, 4.805)` | Logo i taśma nad przecinającymi je pasami. Skrócono taśmę przy wejściu do G7 do proporcji tekstury 8:1. |
| Karta Tymona wystaje poza blat | `(-4, .978, 22.57)` | Karta o boku 0,32 m mieści się na podstawce i blacie, w `(-3.72, .969, 22.655)`. |
| Hologram Helixy wychodzi nad światło portalu, poświata wewnętrznych drogowskazów wchodzi w płytę galerii | `(-2.85, 2, 20.22)`, `(-19/0/19, 3.9, -8.296)` | Hologram mieści się na pełnej ścianie. Zmniejszono drogowskazy pod galerią do dostępnego pasa 0,4 m. |
| Wiszące modele i osprzęt ścienny | `(-8.75, 1.15, 20.3)`, `(-6/-4.7/-3.5, 1.72, 19.64)`, `(-6/-4.7/-3.5, 2.55, 19.47)` | Terminal osadzono na ścianie i dodano dopasowaną kolizję. Przesunięto obudowy myjni do lica ściany. |
| Lewitujący przewrócony wózek | `(20, .49955, 1.5)` | Obniżono blok o 66,14 mm według pomiaru obróconej siatki GLB. |
| Niewidzialne narożniki kolizji donic, pełna kolizja nad liśćmi i wokół ażurowych rzeźb oraz robotów | Donice `(-5, 0, 28.6)`, `(-4.45, 0, 32.45)`, `(±6, 0, -16)`, `(±21, 0, -16)`, `(±7, 0, -27)`, `(±24, 0, -28)`, `(±10, 0, -20)`, `(±20, 0, -29)`. Helisy `(±14, .54, -23)`. Roboty `(-6, 0, 3.5)`, `(5.9, 0, 10)` | Cztery obrócone bryły odwzorowują obrys siedzisk i cokołów. Podstawy, kolumny robotów i maszty mają osobne kolizje dopasowane do widocznych części. |
| Zbędny niewidoczny blok z przodu kołyski | `(-19, 1, .006)` | Usunięto blok w obrębie istniejącego kolidera kołyski. Tabliczka ma własny widoczny nośnik. |
| Wąskie ślepe szczeliny przy ścianie, zasłonach i siedziskach | Regał G2 `(-23, 0, 21)`. Gabloty G5 `(-8.8, 0, -4.8/2.4/8.6)`. Zasłony G3 `(12.58 lub 25.42, 1.22, 10/16.2/22.4/28.6)`. Siedziska `(±6.5, 4.4, -31.6)` | Dosunięto regał i gabloty do ściany, zasłony do przegród. Za siedziskami na platformie uzyskano około 0,9 m odstępu od balustrady. |
| Puste szczeliny i przecięcia w ościeżu windy | `(0, 0, -38)`, `(±3, 5, -36.5)`, `(±2.13, 1.8, -38.5)` | Zlicowano ściany z ramą, poszerzono próg w zakresie wnęki i domknięto styk bocznych ścian z tylnymi. |
| Niezabezpieczone boki przy szczytach ramp | `(±25.18, 4.15, -12.56)` | Dopasowano barierki do obrysu ramp i wypełniono oba boki każdej rampy szkłem między podłogą a poręczą. |
| Światła zanurzone w listwach, światło donic poza linią oprawy, położenie opraw na krawędzi podłogi lub na listwie | `(-25.9, 2, 25)`, `(-16, 1.9, 32.12)`, `(±6, 1.05, -16)`, `(±7, 1.05, -27)`, `(±12, 9.3, -18/-32)` | Rozdzielono emitery i wsporniki, obniżono akcenty donic do pierścieni pod siedziskami, przesunięto górne oprawy i ich światła do `x = ±11`, neon na brzeg podciągu. |

### Ustalenia dla architekta

- Wózek w `(20, .43341, 1.5)` opiera się o posadzkę. Wewnątrz jego obróconego kolidera punkt `(20, .84545, 1.12116)` nadal leży 0,270 m od najbliższego trójkąta GLB. Blok współdzieli obrót, pozycję i rozmiar z modelem, a niezależna dekoracja udostępnia tylko yaw. Oddzielny obrót modelu i kolidera pozwoli dopasować kolizję do korpusu oraz uchwytu. [Tworzenie kolidera](../../src/scenes/roomScene.ts#L1225) · [Osadzenie modelu](../../src/scenes/roomScene.ts#L1338) · [Schemat dekoracji](../../src/world/dressingSchema.ts#L277)
- Audyt podparcia sprawdza środek naklejki, a w przypadku szyldu również tylko środek promienia skierowanego do przodu. Hologram w pierwotnej pozycji `(-2.85, 2, 20.22)` miał cztery podparte kolumny próbek z pięciu, lecz audyt go nie zgłaszał. Regresja mapy sprawdza pełny prostokąt i wyklucza przezroczyste nośniki. [Reguła audytu](../../src/world/mapAuditLayout.ts#L1171)
- Dwa zgłoszenia `doorToWall` w `(0, 0, 35.78)` i `(0, 0, -39.78)` wskazują zewnętrzne strony zamkniętych wnęk. Siatka nawigacji potwierdza dojście gracza od środka do obu drzwi. Zgłoszenie mierzy dostępność po obu stronach każdych drzwi. [Reguła audytu](../../src/world/mapAuditLayout.ts#L943)

### Zakres sprawdzenia

Audyt danych, porównanie obróconych AABB z katalogu modeli, próby podparcia, pomiar trójkątów wózka i promienie widoczności GLB uruchomiono lokalnie. Osiemnaście spawnów sprawdzono z wysokości oka w punkcie startu i w progu. Oględziny w Chromium, ręczne próby skoków i przejść oraz ocena tekstur w ruchu wymagają sesji poza sandboxem. Uruchomienie Chromium zakończyło się błędem `spawn EPERM`.
