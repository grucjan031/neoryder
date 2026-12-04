# Dokument projektowy mapy `run9` — Stacja maglevu „Bulwar Północny”

Status: **projekt architekta (2026-11-28), wiąże wykonawców.** Trzecia mapa Bulwaru obok [run5](run5.md) i [run6](run6.md). Do pul trafia dopiero po akceptacji właścicieli.

- Dane: `src/data/rooms/run9.json`, generator `tools/arenas/run/run9.mjs` + `_run9Kit.mjs`, `_run9Rooms.mjs`, `_run9Dress.mjs`.
- Wzorce: [run6](run6.md) (technika, potok, §6 i §7 — nauczki o świetle), [run4](run4.md) §3.4 (winda), [windy](../systems/elevator.md), [kontrakt pokoi](../systems/rooms.md), [ADR 0006](../adr/0006-neon-noir.md).
- Pule (po akceptacji): `roomPools.combat` i `roomPools.elite` w `src/data/sectors/bulwar.json` i `kurogane.json`.

## 1. Idea miejsca

Stacja „Bulwar Północny” to ostatni przystanek maglevu przed deltą. Godzinę temu Helixa ogłosiła „kontrolę sanitarną składu”: pociąg stanął przy peronie z otwartymi drzwiami, pasażerów przepuszczono przez punkt przesiewowy, a stację opróżniono. Zostały walizki, niedojedzone pierogi w barze, kapsuły sypialne z zapalonymi lampkami i tablica odjazdów, na której wszystko jest odwołane. Przez pęknięty świetlik hali głównej leje deszcz prosto na lastryko, ktoś podstawił wiadra.

Jeden styl: **dworzec z epoki, dobudowany techniką z drugiej ręki.** Lastryko, kafle ścienne metra, mosiężne poręcze, drewniane ławki, klapkowa tablica odjazdów, wielki zegar — a na tym naklejone ekrany, skanery Helixy i automaty. Przestronniej i chłodniej niż targ (run6), cieplej niż przychodnia (run5).

Wyróżnik rozgrywki: **stojący pociąg przecina mapę.** Na drugi peron i do wyjścia prowadzą trzy drogi: przez dwa wagony z otwartymi drzwiami po obu stronach albo kładką nad torami.

## 2. Układ

Metry świata. `+X` wschód, `+Z` południe (wejście), `−Z` północ (wyjście). Posadzka `y = 0`. Poziom górny `y = 4.8`. Granice na liczbach całkowitych. Obrys `X ∈ [−30, 30]`, `Z ∈ [−38, 34]` (60 × 72 m).

```text
        X=-30         -10        10              30
 Z=-38  +---------------------[EXIT]--------------+
        | S8 PERON 2  (wiata)        U rampa      |
 Z=-30  |=== TOR: POCIĄG, 3 WAGONY (2 przechodnie)=|  ← pas bez dachu, deszcz
 Z=-24  +-----------------------------------------+
        | S7 PERON 1  (wiata)       U kładka      |
 Z=-14  +------D-------+----D---D---+------D------+
        | S6 POCZEKALNIA D S4 HALA    D S5 PUNKT   |
        | NOCNA, KAPSUŁY |  GŁÓWNA    | PRZESIEWOWY|
 Z=  6  +------D-------+  Z ZEGAREM  +------D------+
        | S2 PASAŻ      D  20 × 36    D S3 PRZE-   |
        | „PERON ZERO”  |  [WINDA] U  | CHOWALNIA  |
 Z= 22  |  bar mleczny  +-----D------+ BAGAŻU     |
        |               D S1 HALA    D            |
 Z= 34  +---------------+ BILETOWA --+------------+
                          [ENTRY]
          D przejście dołem   U wejście na poziom górny
```

| ID | Strefa | X | Z | Strop | Dominanta światła | Rozpoznanie w sekundę |
|---|---|---|---|---|---|---|
| S1 | Hala biletowa | −10…10 | 22…34 | 6 m | bursztyn + ciepła biel | rząd bramek biletowych, automaty, okienka kas |
| S2 | Pasaż „Peron Zero” | −30…−10 | 6…34 | 4,8 m | bursztyn | bar mleczny z ladą i stolikami, kioski, automaty z napojami |
| S3 | Przechowalnia bagażu | 10…30 | 6…34 | 4,8 m | błękit | ściany skrytek, wózki z walizkami, lada rzeczy znalezionych |
| S4 | Hala główna z zegarem (największa) | −10…10 | −14…22 | 12 m, świetlik | ciepła biel + bursztyn zegara | wiszący zegar, klapkowa tablica odjazdów, ławki, galeria, deszcz przez świetlik |
| S5 | Punkt przesiewowy Helixy | 10…30 | −14…6 | 4,2 m | zieleń | bramki skanerów w rzędach, taśmy kolejkowe, kabiny, ekrany |
| S6 | Poczekalnia nocna | −30…−10 | −14…6 | 4,8 m | fiolet | piętrowe kapsuły sypialne ze światłem w środku, fotele, automaty |
| S7 | Peron 1 | −30…30 | −24…−14 | wiata 7 m | błękit + ciepła biel | ławki peronowe, pylony z numerem, pas ostrzegawczy, bok pociągu |
| S8 | Tor z pociągiem i peron 2 | −30…30 | −38…−24 | wiata 7 m nad peronem, nad torem brak | bursztyn ostrzegawczy + błękit | pociąg w deszczu, wnętrza wagonów, wyjście windą towarową |

### 2.1. Przejścia (światło ≥ 4,0 × 3,2 m, bez drzwi; rama i szyld strefy docelowej)

| Połączenie | Otwór |
|---|---|
| ENTRY → S1 | Z = 34, X −2…2; drzwi `entry` (0, 1.5, 34.5) |
| S1 ↔ S2 | X = −10, Z 26…30 |
| S1 ↔ S3 | X = 10, Z 26…30 |
| S1 ↔ S4 | Z = 22, X −5…5 (szeroko, tu stoją bramki biletowe z przejściami) |
| S2 ↔ S4 | X = −10, Z 12…16 |
| S3 ↔ S4 | X = 10, Z 12…16 |
| S2 ↔ S6 | Z = 6, X −22…−18 |
| S3 ↔ S5 | Z = 6, X 18…22 |
| S6 ↔ S4 | X = −10, Z −6…−2 |
| S5 ↔ S4 | X = 10, Z −6…−2 |
| S4 ↔ S7 | Z = −14, dwa otwory: X −7…−3 i X 3…7 |
| S6 ↔ S7 | Z = −14, X −22…−18 |
| S5 ↔ S7 | Z = −14, X 18…22 |
| S7 ↔ S8 | przez wagony (§2.3) i kładką (§2.2) |
| S8 → EXIT | Z = −38, X 12…16; drzwi `exit` (14, 1.5, −38.5), portal `bw_freight_lift_frame` |

### 2.2. Poziom górny `y = 4.8`

- **Galeria hali głównej:** pas 3 m wzdłuż ściany zachodniej (X −10…−7), północnej (Z −14…−11) i wschodniej (X 7…10) hali S4, od Z −14 do Z 16. Balustrady z mosiężnych rur i szkła (bryły, ciągła kolizja).
- **Rampa w hali:** wzdłuż ściany zachodniej, z posadzki przy Z 18 na galerię przy Z 8 (4,8 m na 10 m, szer. 3 m); pod rampą pokład galerii ma wycięcie, prześwit nad biegiem ≥ 2,6 m.
- **Kładka nad torami:** z północnej galerii przez otwór w ścianie Z = −14 (X −2…2, na wysokości 4,8…8,0) prosto na północ nad peronem 1 i torem do Z −34, szer. 4 m (X −2…2). Nad torem kładka jest odkryta (pada na nią deszcz).
- **Rampa na peronie 2:** z kładki przy Z −34 w dół na wschód wzdłuż Z −36…−33 (X 2 → 12, 4,8 → 0).
- **Schody-rampa na peronie 1:** z kładki przy Z −19 w dół na zachód (X −2 → −12, wzdłuż Z −20,5…−17,5).
- **Działająca winda** (§2.4) łączy posadzkę hali z galerią wschodnią.
- Zejścia z góry: rampa w hali, winda, rampa na peron 1, rampa na peron 2. Wykonawca może przesunąć pomosty i rampy o kilka metrów, jeśli zachowa rzędną 4,8 m, kąt biegu ≤ 26°, obrys stref i komplet zejść.

### 2.3. Tor i pociąg

- Torowisko: pas Z −30…−24 na całej długości X −30…30, obniżony do `y = −1,2` (niedostępny: krawędzie peronów mają na nim pełną kolizję do wysokości 1,1 m poza drzwiami wagonów; samo dno toru bez `walkable`).
- Pociąg: trzy wagony po 18 × 4,4 × 3,6 m (dł. × szer. × wys.) w osi Z = −27, środki w X = −20, 0, 20; podłoga wagonów na `y = 0` (równo z peronami, bez progu). Między wagonami harmonijki (pełna kolizja).
- **Wagon środkowy (X −9…9) i wschodni (X 11…29) są przechodnie:** po dwie pary drzwi 2,2 × 2,4 m na każdym boku, naprzeciw siebie, otwarte; w środku rzędy foteli, poręcze, bagaż — osłony w poprzek linii strzału. Wagon zachodni ma drzwi zamknięte (zasłonięte żaluzjami Helixy, w oknach zielona poświata) — to tylko bryła i tło.
- Wagony są z brył (podłoga `walkable`, ściany z otworami, dach, pas okien ze szkła `glass_clear`), detale z modeli (§3.1). Na bokach malowanie `stn_train_livery`.
- Nad torem nie ma dachu: deszcz pada na dachy wagonów i w szczeliny między wiatami. `rainShelters` nad obiema wiatami, nad wnętrzami wagonów i wszystkimi stropami.
- Końce toru (X = ±30) otwarte na miasto: panorama, wiadukt maglevu ciągnący się dalej, wieże z szyldami (5–6 brył `facade`, 6 szyldów `neon`/`holo` z `flicker`), bariera na krawędzi.

### 2.4. Winda

Jedna działająca winda wg [kontraktu](../systems/elevator.md), zestaw modeli `bw_elevator_*` (§3.1):

```json
"elevators": [{
  "id": "hall-gallery-lift", "x": 8.5, "z": 19, "width": 2.6, "depth": 2.6,
  "startStop": 0, "model": "bw_elevator_cab",
  "stops": [{ "y": 0, "doorSide": "n" }, { "y": 4.8, "doorSide": "n" }]
}]
```

Szyb stoi w południowo-wschodnim narożniku hali (X 7,2…9,8, Z 17,7…20,3), drzwi na północ na obu przystankach. Górny podest to południowy koniec galerii wschodniej (X 7…10, Z 16…17,7 dosunięty do progu szybu). Żadna bryła nie może przecinać szybu od `y = −0,08` do `7,53`; portalu i panelu NIE wpisuje się do `decor` — rysuje je widok windy. Wykonawca może przesunąć szyb, zachowując te zasady i walidację `validateElevators`.

### 2.5. Deszcz, świetlik, panorama

- Profil pogody `bulwarStationNight` (nowy, wzór `bulwarNightMarket` po szlifie): deszcz `density 0.4`, bez błyskawic, `panoramaEnabled: true`, mgła `density 0.004`, `surface { gloss 0.1, reflections 0.7, puddles 0.4 }`, `hemiIntensity 3.4`, `keyIntensity 1.3`, `sky.horizonColor "#22283f"`, `ambience`: `rain 0.3`. `panoramaDropM: 30`.
- Świetlik hali: w stropie na 12 m pas szkła X −3…3, Z −10…18 z ramą z belek; środkowe pole (X −1…1, Z 2…6) jest rozbite — tam strop ma otwór, pada deszcz (`rainShelters` z wycięciem), na lastryku kałuża `puddle1/2`, `drip`, trzy wiadra i żółty stojak „ślisko” (model).

### 2.6. Walka

- Osłony gęsto: bramki biletowe, automaty, lady, ławki, wózki bagażowe, stosy walizek, skanery, kapsuły, pylony, fotele w wagonach. Żadnego pustego kwadratu > 8 m; w promieniu 4 m od środka każdej strefy osłona.
- S4 to otwarta arena z pionem (galeria z trzech stron, kładka); S2, S3, S5, S6 to pomieszczenia z rzędami osłon i alejkami 2,5–3 m; S7 to długa linia strzału wzdłuż peronu łamana pylonami i ławkami; wagony to wąskie gardła.
- Zagrożenia: `electric_field` 3 × 2 m z cyklem przy kałuży pod świetlikiem w S4 (zerwany kabel lampy) i przy rozdzielni na peronie 2; `explosive_barrel` × 2 (butla przy barze S2, zbiornik serwisowy na peronie 2). Obok ≥ 3 m obejścia.
- Spawny: 18. S1: 1, S2: 2, S3: 2, S4: 2, S5: 2, S6: 2, S7: 2, S8: 3 (z tego 1 w wagonie wschodnim) + 2 na poziomie górnym (`y = 4.8`: galeria zachodnia, kładka nad peronem 1). Kieszenie za pełną osłoną. `minSpawnDistance: 10`, `spawnRing: { minM: 10, maxM: 24 }`, `maxAlive: 10`. Start gracza (0, 0, 31).
- Punkty `A` (0, 0, 8 — hala), `B` (20, 0, −27 — wagon wschodni), `C` (0, 4.8, −27 — kładka nad torem).

## 3. Fundamenty

| ID | Zmiana | Pliki |
|---|---|---|
| F-01 | Profil `bulwarStationNight` wg §2.5 | `src/data/weather/bulwarStationNight.json` + listy profili w testach |
| F-02 | Trzy materiały: `stn_terrazzo` (`scale 0.4, roughness 0.65, metalness 0.03, bump 0.25, wetness 0.3, tint "#4a5266"`), `stn_platform_tiles` (`scale 0.4, roughness 0.75, metalness 0.03, bump 0.4, wetness 0.5, tint "#3f4759"`), `stn_wall_tiles` (`scale 0.5, roughness 0.7, metalness 0.02, bump 0.3, wetness 0.1, tint "#5b6478"`) + wersje komiksowe | jak F-02 w run6 |
| F-03 | Nowe modele w listach audytu: `WALL_FIXTURES` (`bw_stn_locker_wall`, `bw_stn_departure_board`, `bw_stn_ticket_window`, `bw_elevator_shaft_door`, `bw_elevator_call_panel`), `PASSAGE_FIXTURES` (`bw_stn_ticket_gate`, `bw_stn_scanner_arch`, `bw_elevator_shaft_door`), `CEILING_FIXTURES` (`bw_stn_hall_clock`, `bw_stn_pendant_lamp`) | `src/world/mapAudit.ts` |

### 3.1. Modele Blender — nowy zestaw `tools/blender/sets/bulwar_station.py` (id `bw_stn_*` i `bw_elevator_*`, prefiks `bw_` już zarejestrowany)

Materiały: istniejące z PALETTE (`mat_metal`, `mat_trim`, `mat_wood`, `mat_lacquer`, `mat_machine`, `mat_rubber`, `mat_plastic`, `mat_glass_clear`, `mat_hivis` jako mosiądz, `mat_container_*`, `mat_light_panel`, `mat_neon_amber|green|blue|violet`, `mat_screen_status`). Zakaz czerwieni, cyanu, turkusu, magenty, różu. Przód +Z, środek podstawy w Y = 0.

| ID | Obwiednia X × Y × Z | Bryła |
|---|---|---|
| `bw_stn_ticket_gate` | 1,3 × 1,1 × 1,6 | Bramka biletowa: dwa korpusy ze stali z zaokrąglonymi czołami, między nimi skrzydła ze szkła (uchylone), czytnik z bursztynową diodą, strzałka zielona. Światło przejścia 0,7 m; ustawiane rzędami. |
| `bw_stn_ticket_machine` | 0,9 × 1,9 × 0,7 | Automat biletowy: korpus z ekranem, klawiatura, szczelina, podajnik, naklejki, daszek z listwą świetlną. |
| `bw_stn_ticket_window` | 2,4 × 2,6 × 0,5 | Okienko kasy: rama z drewna i mosiądzu, szyba z otworem do mówienia, lada, żaluzja opuszczona do połowy, tabliczka-ramka. |
| `bw_stn_departure_board` | 6,0 × 2,4 × 0,4 | Klapkowa tablica odjazdów: rama stalowa, 8 rzędów klapek (rytm płytek z uskokami), górna belka z zegarem cyfrowym, zawiesia; front to pole pod teksturę. |
| `bw_stn_hall_clock` | 1,8 × 2,6 × 1,8 | Czterostronny zegar wiszący: sześcian ze ściętymi narożami, cztery tarcze `mat_light_panel` z bursztynowymi wskazówkami i znacznikami, mosiężna obręcz, pręt-zawiesie 1,0 m do stropu. |
| `bw_stn_bench` | 2,4 × 0,95 × 0,7 | Ławka dworcowa: żeliwne boki z ornamentem (proste łuki), siedzisko i oparcie z listew, podłokietnik w środku. |
| `bw_stn_platform_bench` | 3,0 × 2,3 × 0,9 | Ławka peronowa z wiatrołapem: ławka + szklana ścianka z ramą + daszek + ramka rozkładu. |
| `bw_stn_kiosk` | 2,6 × 2,7 × 1,8 | Kiosk: budka z ladą, stojak z gazetami i pocztówkami, lodówka z napojami (świeci), roleta, szyld-ramka na dachu. |
| `bw_stn_milk_bar_counter` | 3,6 × 2,3 × 1,1 | Lada baru mlecznego: witryna z talerzami, bemary z pokrywami, kasa, za ladą okienko wydawki z półką, tablica menu-ramka nad ladą, lampa. |
| `bw_stn_bar_table` | 1,6 × 1,05 × 1,6 | Wysoki stolik barowy z czterema stołkami, na blacie talerze z pierogami, kubki, serwetnik. |
| `bw_stn_vending` | 1,0 × 1,95 × 0,8 | Automat z napojami: przeszklony front z rzędami puszek (rytm walców), panel wyboru, wnęka odbioru, listwa `mat_neon_blue`. |
| `bw_stn_locker_wall` | 3,0 × 2,4 × 0,6 | Ściana skrytek bagażowych: 5 × 4 drzwiczki z numerami-płytkami i zamkami, trzy uchylone (w jednej walizka), panel płatności w środku. |
| `bw_stn_luggage_cart` | 1,5 × 1,5 × 0,8 | Wózek bagażowy: rama z rur, na nim trzy walizki i torba (różne bryły, pasy, rączki), jedno kółko skręcone. |
| `bw_stn_suitcase_pile` | 1,4 × 1,0 × 1,0 | Porzucone walizki: 4–5 sztuk w stosie i na boku, jedna otwarta z ubraniami (fałdy), plecak. |
| `bw_stn_lost_found_shelf` | 2,4 × 2,2 × 0,6 | Regał rzeczy znalezionych: parasole w koszu, kapelusze, proteza dłoni w pudełku, pluszak, czajnik, etykiety na sznurkach. |
| `bw_stn_scanner_arch` | 1,4 × 2,5 × 1,0 | Bramka skanera Helixy: łuk z dwóch słupów i belki, wewnątrz listwy `mat_neon_green`, ekran boczny `mat_screen_status`, podest z gumy, kable. Światło przejścia 0,9 × 2,1. |
| `bw_stn_queue_post_set` | 2,4 × 1,0 × 0,5 | Dwa słupki kolejkowe z taśmą (taśma to cienka bryła, oliwka), podstawy-talerze. |
| `bw_stn_screening_booth` | 2,0 × 2,4 × 2,0 | Kabina badania: trzy ścianki z paneli i szkła mlecznego, fotel, ramię skanera z głowicą, monitor, zasłona z fałdami. |
| `bw_stn_sleep_pods` | 2,4 × 2,6 × 2,2 | Piętrowe kapsuły sypialne 2 × 2: obłe otwory z roletami (jedna podniesiona — w środku materac i lampka `mat_neon_violet`), drabinka, panel płatności, numer-ramka. |
| `bw_stn_waiting_seats` | 2,6 × 0,95 × 0,7 | Rząd czterech kubełkowych foteli na belce, na jednym gazeta, pod spodem torba. |
| `bw_stn_platform_pylon` | 0,9 × 3,4 × 0,5 | Pylon peronowy: słup z kasetonem numeru peronu (ramka na teksturę 0,8 × 0,8), pod nim ekran odjazdów i głośnik, przycisk alarmu bursztynowy. |
| `bw_stn_seat_row` | 2,0 × 1,25 × 0,6 | Rząd trzech foteli wagonu z zagłówkami i uchwytem, pod nimi grzejnik; do ustawiania parami plecami. |
| `bw_stn_handrail_set` | 0,5 × 2,3 × 2,0 | Poręcze wagonu: dwa pionowe drążki od podłogi do sufitu połączone poziomą rurą z uchwytami-pętlami (mosiądz). Kolizja tylko drążki. |
| `bw_stn_pendant_lamp` | 0,9 × 1,4 × 0,9 | Lampa dworcowa wisząca: mleczny klosz-kula w mosiężnej koronie, pręt 0,6 m do stropu (góra styka się ze stropem). Wariant `bw_stn_pendant_lamp_amber` z `mat_neon_amber`. |
| `bw_stn_wet_floor_set` | 1,6 × 0,7 × 1,2 | Trzy wiadra (jedno przewrócone), żółto-ochrowy stojak „ślisko”, mop oparty o stojak, szmata. |
| `bw_stn_info_totem` | 0,8 × 2,4 × 0,4 | Totem informacyjny: smukła płyta z ramką na mapę sieci 0,7 × 1,2, podświetlana krawędź, przycisk pomocy. |
| `bw_elevator_cab` | 2,6 × 2,9 × 2,6 | Kabina windy dworcowej: podłoga z lastryka (wierzch dokładnie na `y = 0`, bez progu), sufit z panelem `mat_light_panel` na 2,65 m, ściany wschodnia, zachodnia i południowa z drewnianą boazerią do 1,1 m i szkłem powyżej, mosiężna poręcz; **strona północna (−Z) całkowicie otwarta**; panel sterowania na ścianie wschodniej przy narożniku północnym: środek w (1,06, 1,35, −0,96), przyciski GÓRA `mat_neon_green` na 1,55 m i DÓŁ `mat_neon_amber` na 1,16 m, zwrócone na zachód. |
| `bw_elevator_shaft_door` | 3,0 × 3,2 × 0,35 | Portal drzwi szybu: ościeżnica z mosiądzu i kamienia, nadproże z półokrągłym wskaźnikiem piętra (strzałka-wskazówka), światło wejścia 2,2 × 2,7 m w środku. **Dwa osobne obiekty-dzieci o nazwach dokładnie `door_left` (początek w x = −0,55) i `door_right` (x = +0,55)**, każdy skrzydło 1,1 m ze szkłem i mosiężną ramą, z geometrią wokół własnego początku — silnik je przesuwa i skaluje (wzór: `off_elevator_shaft_door`, `res_elevator_shaft_door`). Front +Z. |
| `bw_elevator_call_panel` | 0,45 × 1,45 × 0,22 | Panel wezwania: mosiężny pylon przyścienny z przyciskiem, ekranik pozycji, front +Z (wzór `res_elevator_call_panel`). |

Podglądy do `tools/blender/previews/bulwar/`, wpisy w `docs/assets.md`, pomiary w `mapModelBounds.json`, test w `tests/unit/bulwarModels.test.ts`.

### 3.2. Tekstury — zestaw `stn` (kategorie tylko `surfaces`, `komiks/surfaces`, `signs`, `decals`)

Paleta: bursztyn `#ffae1a`, ciepła biel `#fff1d6`, zieleń `#6dff4a`, błękit `#3d7bff`, fiolet `#8a5cff`, mosiądz `#b98a3a`, drewno `#5a4a3c`, grafit `#2a3344`, lastryko `#4a5266`. Zakaz czerwieni, cyanu, turkusu, magenty, różu.

| ID | Kategoria / rozmiar | Treść |
|---|---|---|
| `stn_terrazzo`, `stn_platform_tiles`, `stn_wall_tiles` | surfaces 1024² | Lastryko z mosiężnymi dylatacjami; ryflowane płyty peronu; podłużne kafle ścienne metra z fugą. |
| `komiks_stn_*` (3) | komiks/surfaces 1024² | Wersje komiksowe. |
| `stn_sign_stacja` | signs 1024×256 | „BULWAR PÓŁNOCNY” — emaliowana tablica stacji, mosiężna rama, piktogram maglevu. |
| `stn_sign_kasy`, `stn_sign_pasaz`, `stn_sign_bagaz`, `stn_sign_hala`, `stn_sign_kontrola`, `stn_sign_poczekalnia`, `stn_sign_peron1`, `stn_sign_peron2`, `stn_sign_winda` | signs 512×256 | Jednolity system informacji dworca (piktogram + tekst, ten sam krój): KASY, PASAŻ PERON ZERO, PRZECHOWALNIA BAGAŻU, HALA GŁÓWNA, KONTROLA SANITARNA — HELIXA (ten jeden w stylu korporacji, zieleń), POCZEKALNIA NOCNA, PERON 1, PERON 2, WINDA. |
| `stn_board_departures` | decals 1024×512 | Tablica odjazdów: 8 wierszy godzina / kierunek / peron / uwagi, wszystkie z uwagą „ODWOŁANY”, bursztynowe klapki na graficie. |
| `stn_screen_helixa` | decals 512×768 | Ekran Helixy: podwójna helisa, „KONTROLA SANITARNA SKŁADU — DZIĘKUJEMY ZA CIERPLIWOŚĆ”, zieleń i błękit. |
| `stn_map_network` | decals 512×768 | Schemat linii maglevu: kolorowe linie (bursztyn, błękit, fiolet, zieleń), stacje, jedna przekreślona. |
| `stn_platform_edge` | decals 1024×256 | Pas ostrzegawczy krawędzi peronu: bursztynowe guzki i napis „NIE PRZEKRACZAĆ LINII”. |
| `stn_menu_bar` | decals 512×768 | Menu baru mlecznego: „PIEROGI 9 / KOPYTKA 8 / KOMPOT 3 / ZUPA 6”, litery wsuwane w listwy. |
| `stn_poster_wall` | decals 1024×512 | Gablota ogłoszeń dworca: rozkłady, komunikaty, zdarte plakaty. |
| `stn_train_livery` | decals 1024×256 | Pas malowania wagonu: granat z bursztynową linią, numer składu „MG-204”, piktogram drzwi. |
| `stn_pod_numbers` | decals 512×256 | Numery kapsuł „K1 K2 K3 K4” z diodami zajętości. |

### 3.3. Easter eggi (12, każdy osobna tekstura `decals`)

| Nr | ID (rozmiar) | Gdzie | Treść | Nawiązanie |
|---|---|---|---|---|
| 1 | `stn_ee_kamienna` (512×256) | S4, pod tablicą odjazdów | „KAMIENNA — ODWOŁANY (OD 11 LAT)” | fabuła, kryjówka |
| 2 | `stn_ee_reka` (512×768) | S3, lada rzeczy znalezionych | „ZNALEZIONO: RĘKA LEWA, SPRAWNA. WŁAŚCICIEL PROSZONY O POMACHANIE DRUGĄ.” | motyw gry |
| 3 | `stn_ee_bar` (512×768) | S2, przy ladzie baru | „DANIE DNIA: WCZORAJSZE. KOMPOT: Z ARCHIWUM.” | humor |
| 4 | `stn_ee_skan` (512×768) | S5, przy bramkach | „HELIXA DBA O CIEBIE. PROSIMY NIE MRUGAĆ PODCZAS SKANU.” | fabuła, Helixa |
| 5 | `stn_ee_kapsuly` (512×768) | S6, cennik kapsuł | „DRZEMKA 15 MIN — 8 / SEN PEŁNY — 40 / SEN BEZ REKLAM — 90” | motyw gry |
| 6 | `stn_ee_peron` (512×256) | S7, tabliczka na filarze | „PERON 9½ W REMONCIE. PROSIMY NIE WBIEGAĆ W FILAR.” | popkultura |
| 7 | `stn_ee_nadia` (256×256) | S3, karteczka na skrytce | „N.K. — SKRYTKA 42. KLUCZ MA ISKRA.” | fabuła, Nadia Korsak |
| 8 | `stn_ee_iskra` (512×256) | S1, napis na automacie | „ISKRA TU BYŁA. OCHRONA TEŻ, ALE PÓŹNIEJ.” | fabuła, Iskra |
| 9 | `stn_ee_automat` (512×256) | S6, naklejka na automacie | „AUTOMAT PRZYJMUJE: KREDYTY, RATY, NERKĘ (LEWĄ)” | motyw gry |
| 10 | `stn_ee_miejsce` (512×256) | S8, w wagonie środkowym | „MIEJSCE DLA OSÓB Z IMPLANTEM POWYŻEJ 40% CIAŁA” | motyw gry |
| 11 | `stn_ee_opoznienie` (512×256) | S7, ekran pylonu | „OPÓŹNIENIE MOŻE ULEC ZMIANIE. ZWIĘKSZENIU.” | humor |
| 12 | `stn_ee_bagaz` (512×256) | S8, skrzynie na peronie 2 | „KUROGANE ARMS — BAGAŻ PODRĘCZNY (48 SZT.)” | fabuła, Kurogane |

## 4. Wyposażenie stref

- **S1.** 5 × `bw_stn_ticket_gate` w rzędzie w przejściu do hali (Z ≈ 22,6; skrajne przejścia wolne ≥ 1,6 m dla nawigacji), 4 × `bw_stn_ticket_machine`, 3 × `bw_stn_ticket_window` w ścianie wschodniej, `bw_stn_info_totem` × 2 z `stn_map_network`, `stn_sign_stacja` nad wejściem, lampy `bw_stn_pendant_lamp`, `bw_stn_suitcase_pile` × 2, EE8.
- **S2.** `bw_stn_milk_bar_counter` × 2 w linii przy ścianie zachodniej, 8 × `bw_stn_bar_table`, 3 × `bw_stn_kiosk`, 4 × `bw_stn_vending`, `steam` nad bemarami, lamperia z kafli `stn_wall_tiles`, `stn_menu_bar`, śmieci `city_trash_bags`, EE3.
- **S3.** 8 × `bw_stn_locker_wall` w trzech rzędach tworzących alejki, 6 × `bw_stn_luggage_cart`, 6 × `bw_stn_suitcase_pile`, lada z `bw_stn_lost_found_shelf` × 3 za nią, błękitne świetlówki z brył, EE2, EE7.
- **S4.** `bw_stn_hall_clock` na środku (zawieszony tak, by spód był na ≈ 6 m), `bw_stn_departure_board` × 2 (nad przejściami na peron, z `stn_board_departures`), 10 × `bw_stn_bench` w dwóch grupach, `bw_stn_info_totem` × 2, `bw_stn_wet_floor_set` pod rozbitym polem świetlika, galeria z balustradą, szyb windy z portalem, pilastry i gzyms z brył na ścianach (rytm co 4 m), EE1.
- **S5.** 6 × `bw_stn_scanner_arch` w dwóch rzędach z `bw_stn_queue_post_set` × 10 w labiryncie kolejki, 4 × `bw_stn_screening_booth` przy ścianie wschodniej, `bw_med_cart` × 3 i `bw_sample_fridge` × 2 (z run5), ekrany `stn_screen_helixa`, EE4.
- **S6.** 6 × `bw_stn_sleep_pods` wzdłuż ścian zachodniej i północnej (z `stn_pod_numbers`), 6 × `bw_stn_waiting_seats` plecami do siebie, 3 × `bw_stn_vending`, `bw_stn_suitcase_pile` × 3, fioletowe listwy, EE5, EE9.
- **S7.** 6 × `bw_stn_platform_bench`, 6 × `bw_stn_platform_pylon` (z `stn_sign_peron1`), słupy wiaty co 6 m (bryły `metal` z głowicami), `stn_platform_edge` wzdłuż krawędzi, `bw_stn_luggage_cart` × 3, `bw_stn_vending` × 2, lampy pod wiatą, EE6, EE11.
- **S8.** Pociąg wg §2.3: w wagonach `bw_stn_seat_row` (po 10–12 na wagon, przejście środkiem ≥ 1,2 m) i `bw_stn_handrail_set` (po 4), `bw_stn_suitcase_pile` w przejściach; peron 2: 4 × `bw_stn_platform_bench`, 4 × `bw_stn_platform_pylon` (z `stn_sign_peron2`), skrzynie `city_crates` z EE12, rozdzielnia z brył, `bw_freight_lift_frame` na wyjściu, bariery `city_highway_barrier` na końcach toru, EE10.

## 5. Kryteria akceptacji

1. `node tools/levels/mapAudit.mjs run9` → `run9: 0 error, 0 warn`; `"run9": 0` w baseline; `npm run check` zielone.
2. `tests/unit/run9Navigation.test.ts`: start → wyjście trzema drogami (wagon środkowy, wagon wschodni, kładka — każda osobno, z dwiema pozostałymi zablokowanymi w teście), 18 spawnów osiągalnych, 8 stref, poziom `y = 4.8` z kompletem zejść, kapsuła mieści się na spawnach, brak pustego kwadratu > 8 m, dno toru nieosiągalne. `tests/unit/run9Mounts.test.ts` na wzór `run6Mounts.test.ts` (≤ 64 światła, każde z widocznym źródłem, ≥ 1,6 m od ścian). `tests/unit/elevatorExit.test.ts` rozszerzony o `run9`.
3. W każdym kadrze `shots`: ≤ 800 wywołań rysowania (cel ≤ 650) i ≤ 1,0 mln trójkątów.
4. Osiem kadrów FPP rozpoznawalnych w sekundę; w hali widać deszcz przez świetlik i zegar; z peronu widać pociąg w deszczu i miasto na końcu toru.
5. Bramka architekta ≥ 7/10.

## 6. Nauczki z run5 i run6 (wiążą od pierwszego przebiegu)

1. **Światło — limit i źródła:** silnik zapala naraz tylko 8 świateł punktowych, a test trzyma ≤ 64 w mapie. Ciepła baza: co druga–trzecia oprawa, barwa `#ffd3a0`, moc ok. 0,27 tego, co „wygląda rozsądnie” (inaczej strop i posadzka przepalają się w białe owale). Barwa strefy: 3–6 akcentów na strefę z widocznym źródłem (świetlówka `neon_<barwa>` 0,9 m na lince) + świecąca listwa `neon_<barwa>` 7 × 5 cm na obwodzie strefy 30 cm pod stropem (w wysokich halach na 3,9 m). Wzór: `ACCENTS`, `BAND`, `WARM_SCALE`, `WARM_TINT` w generatorze run6.
2. Żadne `lights[]` bliżej niż 1,6 m od ściany; wszystkie z `groundGlow: false` i `floorY`; zero `cone: true`; ≥ 1,2 m pod stropem lub pokładem nad nimi.
3. **Materiały:** `roughness ≥ 0,6`; stropy ciemne i matowe (`roof_tar`, `concrete`), pokłady pomostów z desek albo kamienia, nie ze stalowej kraty.
4. **Wydajność:** bryły bez modelu NIE dostają `instance: true`; `instance: true` tylko dla powtarzalnych modeli; drobne bryły w 5–6 materiałach; `arenaMeta.batchCellM` 40.
5. **Gęstość:** ściany mają cokół, lamperię i rytm pionów, stropy belki, posadzki oznaczenia (ale ten sam decal posadzki najwyżej w dwóch strefach). Każda strefa ≥ 40 rekwizytów. Każda ściana dłuższa niż 6 m ma coś na wysokości oczu: gablotę, ekran, plakat, tablicę.
6. **Easter eggi:** plakaty min. 1,2 × 1,8 m, tabliczki min. 0,9 × 0,45 m, karteczki 0,45 m, środek na 1,5–1,7 m, kadry `ee01…ee12` prostopadle z 1,8–2,2 m.
7. **Tekstury:** mapa wskazuje tylko z `decals/` i `signs/`; ekrany to decale na ciemnej bryle.
8. **Winda:** portal i panel rysuje widok windy z zestawu `bw_elevator_*`; nie dublować ich w `decor`.

## 7. Szlif i odbiór (2026-11-28)

Mapa powstała jako `run8`; po wejściu elektrowni fuzyjnej na main została przemianowana na `run9`.

- **Ocena architekta:** ok. 7/10. Wagony 8, perony 7, punkt przesiewowy 7, bar mleczny 7, hala główna 7.
- **Liczby:** audyt 0 błędów / 0 ostrzeżeń, 56 świateł (limit 64). Wywołania rysowania: kadr startowy `s1a` 706 (limit 800, cel 650), `s7a` 656, `s8a` 647, hala `s4a` 614.
- **Co zadziałało w hali (trzy rundy):** przy 12 m wysokości lampy na 6,9 m muszą mieć moc ok. 115 i zasięg 26 m — moc 48 dawała granatową halę. Barwę daje świecąca listwa `neon_amber` 9 × 9 cm pod krawędzią galerii i bursztynowe światła pod pokładem, nie biała `light_panel`.
- **Wywołania a szyldy:** jeden szyld `neon` to ok. 5 wywołań (napis, poświata, rama, snop, w kilku przebiegach). Usunięcie 18 powtórzonych szyldów peronu (pylony, nadproża drzwi wagonów) zdjęło 90 wywołań z kadru startowego (796 → 706). Zostało 39 szyldów.
- **Znane braki:** z galerii północny koniec posadzki zostaje ciemny (silnik zapala 8 najbliższych świateł); kadr startowy ma 706 wywołań, powyżej celu 650.
- **Status:** mapa poza `roomPools` — czeka na akceptację właścicieli.

## Przegląd błędów (2026-12-03)

Pozycje w metrach, w kolejności `(x, y, z)`. Przy powtarzalnej geometrii podano osie lub zakres występowania.

| Błąd | Pozycja | Poprawka |
|---|---|---|
| Współpłaszczyznowe lica wschodniej ściany szybu i ściany hali | `(9.82, 2.25, 19)`, `(9.82, 6.13, 19)` | Ustawiono lico obudowy na `x = 9.8` i zachowano szerokość szybu. |
| Współpłaszczyznowe zakończenie belki stropowej i zewnętrzne lico ściany | `(10, 11.91, -4)` | Poprzeczne belki hali dochodzą do wewnętrznych lic ścian. |
| Brak dna pod kabiną poza dolnym przystankiem | `(8.5, 0, 19)`, szyb `x = 7.2…9.8`, `z = 17.7…20.3` | Dodano podstawę szybu z wierzchem na `y = -0.10`, pod zakresem ruchu kabiny. |
| Współpłaszczyznowe lica okien, wykładzin i ścian czołowych wagonów | `(-11, 1.85, -29.13/-24.87)`, `(-11, 2.43, -24.88)`, `(-9, 0.62, -29.05)`, `(-9, 1.85, -29.13/-24.87)`, `(9, 0.62, -29.05/-24.95)`, `(9, 1.85, -24.87)`, `(11, 0.62, -29.05/-24.95)`, `(11, 1.85, -29.13/-24.87)`, `(28.93, 1.85, -29.2/-24.8)` | Pasy boczne kończą się na wewnętrznych licach ścian czołowych. |
| Poręcze przecinały siedzenia, a uproszczone kolizje i mocowania mijały podpory modelu | `x = -27.45, -17.45, -7.45, 2.55, 12.55, 22.55`, `y = 0…2.3`, `z = -28.13, -25.87` | Odsunięto poręcze od siedzeń o 9 cm, osadzono kolizje na słupkach po uwzględnieniu obrotu oraz podwieszono słupki pod dach. |
| Pełna kolizja blokowała otwory skanerów | `x = 15, 21, 25`, `y = 0…2.5`, `z = -8, 0.5` | Dwa kolidery wież i jeden poprzeczki zachowują prześwit dla kapsuły. Plakat przeniesiono z otworu na stojak obok skanera. |
| Ściana, rama i portal wyjściowy przecinały model portalu | `(14, 0, -38)` | Ustawiono portal przed licem ściany na `z = -37.16`. Próg prowadzi do drzwi na `z = -38.5`. |
| Słup wiaty stał na osi bezpośredniego wejścia do wagonu | `(15, 3.43, -23)` | Odsunięto słup na `x = 16.6`. Próba ruchu kapsuły Rapiera potwierdziła przejście wszystkimi czterema parami drzwi. |
| Kasy przecinały okucia, walizka przecinała ladę, a lodówka zwężała przejście przy ścianie | Kasy `(9.55, 1.3, 23.45/25.9/32)`, walizka `(26, 0.5, 31)`, lodówka `(24, 1.075, 4.8)` | Odsunięto kasy o 10 cm i walizkę o 20 cm. Przesunięto lodówkę o 60 cm w stronę środka strefy. |
| Otwarte boki progów, możliwość przeskoczenia na tor lub z kładki na dach wagonu, szyny przecinające bariery na końcach | Progi przy `x = -5, 5, 15, 25`, `y = 0`, `z = -29.6, -24.4`; brzegi toru `z = -30, -24`; kładka `(±2, 5.93…6.62, -33…-20.5)`; końce toru `(±29.55, -1.2, -27)` | Osłonięto boki progów i dodano przezroczyste nadstawki przy torze, na kładce i na końcach toru. Skrócono szyny przy końcowych barierach. |
| Nałożone kałuże na tej samej wysokości | `(0.1, 0.015, 3.4)`, `(-0.3, 0.015, 5.1)` | Drugą kałużę podniesiono o 6 mm, zachowując obrys mokrej plamy. |
| Wiszące lub wchodzące w modele ekrany i plakaty | `(-28.29, 1.6, 11)`, `(15, 1.6, -7.43)`, `(-26.83, 1.6, -10)`, `(20, 1.6, 20.36)`, `(-5, 1.6, 24.92)`, `(-23, 1.6, 3.54)`, `(0, 1.6, -29.04)`, `(18.15, 1.6, -16.52)`, `(20, 1.6, -35.9)`, `(26.99, 1.75, -10/0)`, `(-29.66, 2.75, 14)` | Dopasowano pozycje i dodano lokalne stojaki lub uchwyty mocujące. Menu połączono z licem ściany, a tabliczkę pylonu z korpusem. |
| Mapki i numery kapsuł opierały się na obwiedniach modeli, a tablice odjazdów wisiały przed ścianą bez mocowania | `(-3, 1.55, 28.21/15.21)`, `(-25/-16/-12, 2.27, -10.88)`, `(±5, 8.12, -13.24)` | Dodano pełne płyty za naklejkami i wsporniki tablic. Numery są zamontowane nad żaluzjami kapsuł. |
| Zniekształcone nadruki przy krawędzi peronów, na wagonach i na tablicach oraz obrócone w poprzek pasy posadzki | Perony `(x, 0.014, -30.43/-23.57)`; wagony `(x, 0.71, -29.212/-24.788)`; tablice `(±5, 8.12, -13.24)`; portale z §2.1, `y ≈ 3.6`, oraz `(0, 8.24, -14 ± 0.27)`, `(0, 8.21, -24 ± 0.16)`; posadzka `(0, 0.014, 27)`, `(-21, 0.014, 12)`, `(23, 0.014, 15)`, `(18, 0.014, -4)`, `(-20, 0.014, -8)` | Powtórzono krótkie moduły ostrzeżenia, poprawiono proporcje oznakowania i ustawiono długie osie tekstur wzdłuż pasów. |
| Listwy wisiały bez podparcia nad torem, a oprawy przenikały się z zawiesiami i belkami | Listwy `(0, 3.9, -23.775/-30.225)`; zawiesia `(5, 4.45, 25)`, `(-15, 3.25, -9)`; lampy wiaty `x = -15, -5, 15`, `y = 6.3/7.3`, `z = -35.65, -32.35` | Zamocowano listwy na barierach, rozdzielono oprawy od zawiesi i belek. W strefie kontroli rozsunięto sąsiednie punkty światła przy `(14/15, 2.53/2.68, -9)`. |
| Spawn za blisko gracza i spawn na galerii widoczny od wejścia | `(7, 0, 32)`, `(-8.5, 4.8, 1)` | Przeniesiono odpowiednio za automat na `(-8.1, 0, 23.3)` i w głąb galerii na `(-8.5, 4.8, -8)`. |

Audyt po poprawkach ma 0 błędów i 0 ostrzeżeń. Test trasy obejmuje oba portale w obrębie mapy, wszystkie spawny oraz trzy osobne przeprawy przez tor. Sprawdzono także pełne podparcie szyldów i naklejek, wysokość posadzki pod światłami oraz rozłączne obwiednie modeli po obrocie.

Pierwsze wygenerowanie danych przed poprawkami odtworzyło różnicę w wymiarach czterech słupków względem zapisanego JSON. Źródłem była geometria wspólnego monitora w `tools/arenas/run/_run5Kit.mjs:29–46`. Mocowania przy `(-7.72, 1.6, -13.6)`, `(24, 1.6, 30.4)`, `(9, 1.6, -22.8)` i `(20, 1.6, -35.9)` są teraz definiowane w generatorze stacji razem z pozostałymi ekranami.

**Do sprawdzenia przez architekta:** `src/world/mapAuditLayout.ts:927–944` bada dojście z obu stron drzwi. Punkty `(0, 0, 35.78)` i `(14, 0, -39.78)` wypadają za ścianami celowo zamkniętych wnęk. `wallDecalFitsBlock` w `src/world/dressingSchema.ts:249–264` traktuje obwiednię jak pełny nośnik i nie filtruje widoczności ani przezroczystości. Przykład sprzed poprawki to numery kapsuł przy `(-25, 2.27, -10.88)`, gdzie obwiednia obejmuje żaluzje i przestrzeń przed nimi. `src/world/mapAuditLayout.ts:1156–1168` liczy 9 źródeł w promieniu 12 m przy `(-6.25, 4.44, 8.75)`. Limit renderera wynosi 8 (`src/core/tuning.ts:509`), a dobór źródeł odbywa się w `src/render/city/lights.ts:223–228`. Oględziny w Chromium i pomiar wywołań rysowania wymagają środowiska, w którym można uruchomić przeglądarkę.

## Przegląd błędów (2026-12-04)

Pozycje w metrach `(x, y, z)`, przed poprawką. Pominięte wcześniej styki znaleziono pomiarem lic; proporcje oznakowania porównano z wymiarami plików WebP.

| Błąd | Pozycja | Poprawka |
|---|---|---|
| Siatka świetlika miała 16 wspólnych dolnych lic na skrzyżowaniach ram. | `(x ∈ {-3, -1, 1, 3}, 11.84, z ∈ {-10, 2, 6, 18})`. | Podzielono ramy poprzeczne na odcinki między bocznymi licami ram podłużnych. |
| Poziome gzymsy hali zachodziły po 10 cm na prostopadłe gzymsy; listwy świetlne pozostałych pomieszczeń nakładały się w narożnikach na polach 1 × 1 cm. | Hala `(±9.74, 8.49, -13.74/21.74)`; przykładowo hala biletowa `(±9.755, 5.675, 22.245/33.755)`, pasaż `(-29.755, 4.475, 6.245/33.755)`. | Długości poziomych listew uwzględniają odsunięcie i pełną głębokość listew ścian bocznych. |
| Narożniki balustrad oraz LED galerii miały wspólne lica; szkło i poręcze kładki wchodziły w słupy obu bramownic. | Galeria `(±7, 4.495, -11)`, `(-7/-4, 5.88, 5)`; kładka `(±2, 5.33/6.275, -24/-14)` i `(-2, 5.88, -36)`. | Rozdzielono narożniki, a przy bramownicach wycięto z balustrad i nadstawek dokładny obrys słupów. Zachowano ciągłość osłony przed spadkiem. |
| Oznakowanie windy, dwa znaki zagrożenia i cztery szyldy nadal miały zniekształcone proporcje. | `(8.4, 0.014, 16.2)`, `(0.5, 0.018, 4.6)`, `(-26, 0.018, -34.7)`, `(0, 3.62, 33.71)` oraz szyldy tła `(-43.98, 9, -42)`, `(-69.98, 34, -30)`, `(59.98, 23, -18)`. | Przywrócono proporcje 2:1 dla oznaczenia windy i neonów tła, 1:1 dla znaków zagrożenia i 4:1 dla nazwy stacji. |

Nowy `run9Geometry.test.ts` sprawdza odsłonięte wspólne spody brył, proporcje wskazanych tekstur oraz zgodność JSON z generatorem. Pomiary obwiedni modeli po obrocie i skali nie wskazały nowych przecięć modeli. Istniejące testy pełnego podparcia naklejek, `floorY`, mocowań, spawnów i przepraw przechodzą. Audyt: **0 error / 0 warn**. Chromium nie uruchamiano; ręczny odbiór: `?scene=map-walk&map=run9&debug=1`, szczególnie świetlik i obie bramownice kładki.

## Przegląd wizualny (2026-12-04)

Przejrzano arkusze `mapInspector --shots-only` (40 punktów × 4 kierunki, `artifacts/map_scr_qa_before/run9`): stołówka, hala, kapsuły, peron, pociąg i antresola. Nie znaleziono przenikania brył, wiszących elementów, z-fightingu ani rozciągniętych szyldów.

| Błąd | Pozycja | Poprawka |
|---|---|---|
| Brak wykrytych błędów wizualnych | n/d | Bez zmian |
