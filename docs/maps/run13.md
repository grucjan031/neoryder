# Run13 — Oceanarium Nereida, po godzinach

Ocean pod kontrolą Kurogane: numery okazów, telemetria tlenu i wycieczki szkolne,
które nigdy nie dotarły do kasy. Po zamknięciu nadal pracują filtry, pulsują meduzy,
ławice zakręcają wspólnie, a rekin powoli patroluje panoramiczną szybę. Ciepłe
oznaczenia instytucji i mosiężne krawędzie kontrastują z granatem wody, stalowym
błękitem ryb, morską zielenią roślin i fioletem meduz.

## Plan

Jedna kondygnacja, posadzka Y = 0. Północ = −Z. Tylko dwa wnętrza do walki;
zbiorniki są dekoracją poza obszarem nawigacji.

```text
                         X −4         +4
                 Z −40   +----EXIT----+   pełna ściana śluzy
                         :           :
                Z −32    : B       B :   ławki, rafa, ławice
                         :    C      :
     MEDUZY              : XX        :              MIGRACJA
     WODA       Z −24    :           :              WODA
     X −16…−4            :           :              X 4…16
                Z −16    : B       B :
                         :        XX :   naprzemienne szafy filtrów
                         :           :
                 Z  −6   :    B      :
                         : XX        :
                 Z   8   : B       B :
                         +   PORTAL  +
                 Z  12   +----   ----+   pełna ściana portalu
            X −16 :      |          |      : X +16
                  :  B    [holo] [holo]  B  :
     PELAGICZNY   :           A             :       RAFA
     X −28…−16    :  B                   B  :       X 16…28
                  :       KASA    SKLEP     :
     REKIN        :  B      bramki       B  :       REKIN
                 Z 36 +------ENTRY----------+   pełna ściana wejścia
                             START (0,33)

     : szyba od cokołu do sufitu      B ławka
     XX osłona                       A/B/C wymagane punkty schematu areny
     Nad holem i tunelem dodatkowe przeszklone zbiorniki z płaszczkami.
```

| Strefa         | X      | Z      | Wysokość | Wyposażenie i walka                                                                                                                                                                                     |
| -------------- | ------ | ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hol pelagiczny | −16…16 | 12…36  | 9 m      | Dwie lady kasy/sklepu, cztery terminale, bramki, dwie ekspozycje z hologramami, sześć ławek panoramicznych, sklepowe półki z miniaturami ryb. Arena z obustronnymi obejściami lad i pustą osią wejścia. |
| Tunel migracji | −4…4   | −40…12 | 6,6 m    | Osiem ławek, pylony gatunków, trzy naprzemienne szafy filtrów, ciągłe listwy posadzki. Długa oś strzału rozbita osłonami, co najmniej jedno obejście każdej.                                            |

Przeszklenia mają zwykłe kolidery `glass_clear`. Smukłe stalowe szprosy co 8 m
i poprzeczne żebra stropu co 4 m zostawiają duże pola obserwacji. Ściany z drzwiami
wejścia i śluzy oraz portal między wnętrzami są pełne: stalowe panele, ciemny
kamień, bursztynowe znaczniki, ciepłe listwy i tablice. Nie ma szkła w ścianach
drzwi. Nad głową widać wodę i przepływające zwierzęta; górne zbiorniki nie mają
piasku zasłaniającego widok.

## Przejścia, posiłki i osłony

| Przejście   | Współrzędne    | Wolny otwór                  |
| ----------- | -------------- | ---------------------------- |
| Wejście     | X = 0, Z = 36  | 4 × 3 m                      |
| Hol → tunel | Z = 12         | 8 × 6,6 m przed wykończeniem |
| Wyjście     | X = 0, Z = −40 | 4 × 3 m                      |

Start `(0,0,33)`. Dziesięć osiągalnych punktów posiłków: cztery w holu,
sześć w tunelu; każdy co najmniej 10 m od startu. Dyrektor utrzymuje najwyżej
ośmiu wrogów. Punkty A/B/C są wymaganiem istniejącego schematu areny; standardowy
run ich nie używa. Naprzemienne filtry przy `(-1,6;2)`, `(1,6;−10)` i
`(-1,6;−24)` pozostawiają szerokie obejścia i nie zamykają korytarza.
Przy ławkach leżą bilety, plecak i podest dziecięcy; lada i półki mają własne
bryły kolizyjne. Spawny w tunelu są osłonięte przed początkowym widokiem gracza.

## Fauna i siedlisko

Sześć zbiorników, razem **1182 zwierzęta**. Wszystkie modele proceduralne,
z kolorami wierzchołków, konturem postprocessu i animacją w shaderze.

| Zbiornik            | Środek; rozmiar w metrach    | Fauna                                                                |
| ------------------- | ---------------------------- | -------------------------------------------------------------------- |
| Pelagiczny zachodni | (−22;4,5;24); 12 × 9 × 24    | 1 rekin, 2 płaszczki, 240 małych ryb, 24 ryby rafowe, 2 żółwie       |
| Rafa wschodnia      | (22;4,5;24); 12 × 9 × 24     | 1 rekin, 2 płaszczki, 240 małych ryb, 24 ryby rafowe, 2 żółwie       |
| Meduzy zachodnie    | (−10;3,3;−14); 12 × 6,6 × 52 | 14 fioletowych meduz, 160 małych ryb, 20 ryb rafowych, 1 płaszczka   |
| Migracja wschodnia  | (10;3,3;−14); 12 × 6,6 × 52  | 14 bursztynowych meduz, 160 małych ryb, 20 ryb rafowych, 1 płaszczka |
| Strop holu          | (0;12,2;24); 31,5 × 6 × 23,5 | 2 płaszczki, 150 małych ryb                                          |
| Strop tunelu        | (0;9,8;−14); 8 × 6 × 51,5    | 2 płaszczki, 100 małych ryb                                          |

- **Rekin:** długi stalowobłękitny korpus, jasny brzuch, oczy, pięć szczelin
  skrzelowych, płetwa grzbietowa, parzyste piersiowe i niesymetryczny ogon.
  Wolny patrol równoległy do szyby; boczna fala narasta ku ogonowi.
- **Płaszczka:** zakrzywione płetwy z siatki przekrojów, jasny spód, głowa,
  przednie wyrostki i długi cienki ogon. Shader unosi i opuszcza skrzydła.
- **Ławice:** 1050 osobników w sześciu instancjonowanych grupach. Wspólny tor,
  ciasny rozrzut fazy, indywidualne przesunięcie wysokości i uderzenia ogonów.
  Tor sinusoidalny w trzech osiach daje spójne zwroty, bez symulowania boids.
- **Meduzy:** półprzezroczysty klosz, jasny rdzeń i dwanaście falujących ramion;
  pulsujące rozszerzanie klosza oraz powolny dryf w fiolecie/bursztynie.
- **Żółwie:** zielony pancerz z sześciokątnymi płytkami, jasny spód, głowa,
  oczy i cztery płetwy; wolniejszy ruch i spokojna praca przednich płetw.
- **Rafa:** średnie bursztynowe/fioletowe ryby z pasami i odrębnymi płetwami,
  rozproszone nad kamieniami i roślinami.

Na dnie 310 elementów skał, wodorostów i korali. Woda ma zamknięte granatowe,
morskozielone lub fioletowe tło, 505 instancjonowanych bąbelków oraz 34 snopy
światła ze zmiękczonymi krawędziami. Kaustyki na piasku to prosty shader,
bez tekstur renderowanych co klatkę i bez dodatkowych świateł dynamicznych.

Parametry liczebności, skali, torów, szybkości i pracy płetw są w danych
generatora `_run13Dress.mjs` i wygenerowanym JSON. Zamknięta paleta odrzuca
czerwień, cyan i magentę. `aquariumMotion.ts` to czyste funkcje zależne wyłącznie
od danych i czasu; nie używają `Math.random`, DOM, fizyki ani `Rng` runu.
Walidacja obejmuje pełną obwiednię zwierzęcia wraz z deformacją. Ruch nigdy
nie przechodzi przez szybę ani dno. Siedlisko pozostaje kosmetyczne.

## Easter eggi

| Kadr           | Gdzie                                 | Odkrycie                                                                                                                           |
| -------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `eg-wycieczka` | (−8;2,05;35,58), ściana wejścia       | Wycieczka klasy 01-B z Akademii Kurogane na piętrze 64 została odwołana z powodu „odpowiedzi poza kluczem”. Bilety wciąż są ważne. |
| `eg-darczynca` | (11,8;3,5;35,58), nad półkami sklepu  | Program opieki Kurogane numeruje każdy okaz i rejestruje każdy ruch; w cenniku nie ma pozycji „wolność”.                           |
| `eg-rekin19`   | (−3,3;1,55;−36), ostatni pylon tunelu | Znacznik osobnika 19 leży na dnie, ale rekin nadal patroluje szybę. „Nie wpisuj tego do raportu.” Powraca numer szafki 19 z run11. |

## Potok i kontrola

1. `python tools/textures/run13.py` tworzy własne atlasy `oc_species.webp`,
   `oc_secrets.webp` w `public/assets/textures/decals/` oraz hologram
   `holo/oc_telemetry.webp`. Bez assetów zewnętrznych.
2. `node tools/arenas/run/run13.mjs` tworzy wyłącznie `src/data/rooms/run13.json`.
   Dwa kolejne uruchomienia: identyczny SHA-256
   `AA38569510C5C7E5684D40F8AAF2818CBF2EEA263F52AA2487B55C0B680E4AA9`.
3. Mapa ładuje się automatycznie przez `rooms.ts` i `mapAuditCatalog.ts`.
   Jak run11 pozostaje poza pulami `roomPools` do odbioru przez człowieka.
   Dopisany tylko wpis `run13` w baseline audytu; inne mapy bez zmian.
4. `?scene=room-test&room=run13&debug=1`; `god on`, `run clear` pozwalają oglądać
   zbiorniki. `aquarium time 12`, `aquarium time 13`, `aquarium time live`
   służą do kontroli deterministycznych klatek i przywrócenia animacji.
5. `python tools/screens/run13Shots.py --angle d3d11` zapisuje 12 ujęć oraz
   pięć dodatkowych klatek po 1 s w `artifacts/maps/run13/`. Metryki są zapisywane
   po każdym kadrze. Każdy kadr otrzymuje osobny proces Chromium; po awarii
   skrypt ponawia go najwyżej trzykrotnie. Pojedynczy kadr: dopisz jego nazwę.
6. `run13Navigation.test.ts` sprawdza posiłki, wyjście, obejścia, szyby i ściany
   drzwi. `aquarium.test.ts` sprawdza determinizm po serializacji, ruch każdego
   zwierzęcia w objętości, geometrię z marginesem deformacji, błędne dane i
   zwalnianie zasobów. Audyt: `node tools/levels/mapAudit.mjs run13`.

Właściwy odbiór obejmuje spojrzenie na szybę w trakcie walki i sprawdzenie,
czy fauna pozostaje czytelna za czerwonym przeciwnikiem, oraz przejście obu
obejść każdej szafy bez utraty tempa. Brak wpływu fauny na kolizje i fale.

## Odbiór zrzutów i wydajność

Obejrzano wszystkie 17 klatek WebGL w 1280 × 720, ANGLE D3D11. Ujęcia fauny
mają FOV 60° (dostępne w ustawieniach gry), architektura i tablice FOV 90°.
Nie kadrowano ani nie retuszowano obrazów. Oceny są samooceną w skali 0–10.
Pierwsze modele ławic dawały 7,9 mln trójkątów; po uproszczeniu małych ryb
i drobnych elementów siedliska wszystkie kadry mieszczą się poniżej 1 mln.
Poprawiono też zakrzywienie skrzydeł płaszczek, widoczność zwierząt nad głową,
ujęcie osi tunelu oraz tablice zasłonięte przez żebra/półki.

| Kadr           | Draw calls | Trójkąty | Ocena | Uwagi z oględzin                                                                       |
| -------------- | ---------: | -------: | ----: | -------------------------------------------------------------------------------------- |
| `hol-wejscie`  |        318 |  861 922 |   7,5 | Kasy, bramki, hologramy, obie panoramy zbiorników i płaszczki nad głową.               |
| `korytarz`     |        265 |  741 466 |   8,0 | Długa oś, naprzemienne osłony, meduzy po obu stronach i szkło nad głową.               |
| `rekin`        |        212 |  632 750 |   8,0 | Duży korpus, skrzela, jasny brzuch, ogon i sąsiednie gatunki; szpros poza sylwetką.    |
| `plaszczka`    |        206 |  632 510 |   7,5 | Czytelny płaski korpus i długi ogon; druga klatka wyraźnie zmienia układ skrzydeł.     |
| `lawica`       |        217 |  740 082 |   8,0 | Duża spójna grupa, czytelne osobniki, zmiana kierunku i sylwetek po sekundzie.         |
| `meduzy`       |        242 |  801 118 |   8,0 | Półprzezroczyste klosze, rdzenie i liczne ramiona; pulsowanie i dryf widoczne w parze. |
| `zolw`         |        216 |  716 198 |   7,5 | Pancerz, głowa i płetwy oddzielone od tła; spokojny przepływ ponad rekinem.            |
| `drzwi`        |        218 |  573 138 |   7,5 | Pełna stalowa ściana, ciepłe obramowanie, tablica oceanarium i półki sklepu.           |
| `hol-tunel`    |        299 |  801 846 |   7,5 | Drożny portal i widok całej osi bez ekspozycji zasłaniającej korytarz.                 |
| `eg-wycieczka` |        212 |  572 814 |   8,0 | Cała karta przed żebrami, treść wycieczki czytelna.                                    |
| `eg-darczynca` |        215 |  632 934 |   7,5 | Karta nad półkami; widoczna treść programu opieki.                                     |
| `eg-rekin19`   |        222 |  740 218 |   8,0 | Cały dziennik przed pylonem, w tle zbiornik.                                           |

Dodatkowe `rekin-t1`, `plaszczka-t1`, `lawica-t1`, `meduzy-t1`, `zolw-t1`
mają odpowiednio te same oceny: 8,0 / 7,5 / 8,0 / 8,0 / 7,5. Klatki odpowiadają
czasom animacji 12 i 13 s, zapisanym z sekundową przerwą. Różnice obrazów
potwierdzono również liczbowo. Zmiana pozycji wybranego osobnika: rekin
0,189 m, płaszczka 0,030 m, mała ryba 0,413 m, meduza 0,203 m, żółw 0,302 m.
Płetwy i klosze dodatkowo zmieniają kształt w shaderze. Szczegóły:
`artifacts/maps/run13/{metrics,motion,review}.json`.

Maksimum 318 draw calls oraz 861 922 trójkąty pozostaje poniżej celu 650
wywołań / 1 mln trójkątów z potoku run9/run11. Odczyty obejmują rzeczywiste
przebiegi renderera, nie sam koszt statycznych bloków. To nie jest pomiar FPS.

### Runda poprawek (przegląd)

Fauna ma kontury postprocessu i cel-shading jak reszta gry (InstancedMesh
zachowany), smukłe ryby rafowe 4 gatunków (`reef`, `wrasse`, `angelfish`,
`butterfly`), drobne sprite'owe bąbelki, żółwie z zaokrąglonymi płetwami, rekin
z countershadingiem, kolumny-akwaria z meduzami w holu, szkielet wieloryba pod
stropem holu, drzwi z panelami i bursztynową listwą. Rekin w zbiorniku
pelagicznym ma skalę 3,0 (3,75 wychodziło poza zbiornik w walidacji
`aquariumSchema` i psuło ładowanie pokoju). Zrzuty odświeżone po ostatniej
zmianie; oceny z tabeli wyżej pozostają (hol 7,5, korytarz 7,5–8, fauna 8).

## Wyniki sprawdzeń i ograniczenia środowiska

- Końcowe `npm run typecheck` i `npm run lint`: exit 0.
- Końcowy zestaw `aquarium`, `run13Navigation`, `arenaWeather`, `mapAudit`:
  **118/118**, exit 0; `artifacts/run13-final-validation.log`.
- `arenaEnemies`, `arenaTraversal`, `arenaPerf`, uruchomione sekwencyjnie:
  **39/39**, exit 0; `artifacts/run13-arena.log`.
- Audyt finalnego JSON: **0 error, 0 warn**; `artifacts/run13-audit.json`.
- `npm run check`: exit 1. Pierwszy przebieg: 5343 passed, 4 failed, 3 skipped.
  Dwa błędy zmiany (wersja modułu deterministyczności załadowana przed edycją
  oraz lista profili pogody) usunięto i sprawdzono w końcowych 118 testach.
  Dwa pozostałe błędy to `spawnSync node.exe EPERM` w istniejących testach
  `localizationCoverage`, zanim wywołają proces sprawdzający. Ciężkie zestawy,
  do których skrypt przez to nie doszedł, uruchomiono osobno jak wyżej.
- Bezpośrednie sprawdzenie katalogów lokalizacji: nowe dane run13/oceanarium
  mają angielskie nakładki. Pozostaje wcześniejszy brak `rooms/run11.json $.name`,
  poza zakresem tej mapy; `artifacts/run13-i18n.json`.
- `npm run e2e:smoke`: exit 1, **`spawn EPERM` przed startem testów**;
  `artifacts/run13-smoke.log`. Nie można uznać bramki check/smoke za zieloną.
- Komplet zdjęć uzyskano po ponowieniach grup i pojedynczego ujęcia; końcowe
  wywołania dla detali, fauny i osi zakończyły się exit 0. Dłuższe podejścia
  przerywał Chromium (`0x80000003`, odmowa dostępu do kanału procesu).
  Zachowano logi `capture*.log`; skrypt nie ukrywa błędów po trzeciej próbie.

Nie zmieniono innych map, ich danych ani zastanych plików `graphify-out`.
Nie wykonywano commita ani zmiany gałęzi. Review architekta i odbiór w walce
pozostają po stronie prowadzącego; mapa nadal jest dostępna do oględzin jako
`room-test&room=run13`.

## Przegląd błędów (2026-12-04)

Pozycje w metrach, w kolejności `(x, y, z)`. Przy powtarzalnej geometrii podano osie lub zakres występowania. Zmiany wprowadzono w `tools/arenas/run/_run13*.mjs` i `src/render/aquariumModels.ts`, a `src/data/rooms/run13.json` odtworzono bez różnic.

| Błąd | Pozycja | Poprawka |
|---|---|---|
| Skały i inne dekoracje zbiorników wystawały poza szybę (17 z 118 skał), np. skała zbiornika `reef-east` przy `(17.2, 0.48, 16.3)` przez szybę `x = 16` i `migration-east` przy `(5.4, 0.44, -34.9)` przez szybę `x = 4` | wszystkie zbiorniki, `reef-east (17.2, 0.48, 16.3)`, `migration-east (5.4, 0.44, -34.9)` | Każdą dekorację skalowano i przesuwano (`seatDecoration`) tak, by mieściła się we wnętrzu zbiornika (margines 25 cm od szyb, 5 cm od wody) i stała na piasku o grubości `aquariumSandDepth = 0.08`. |
| Wieloryb zawieszony pod kątem i poza osią szklanego stropu | `(0, 5.54, 24)` | Ustawiono szkielet bez obrotu, a jego grzbiet zakończono przy wysokości `y = 8.64`. |
| Współpłaszczyznowe i zbyt wąskie belki oraz szyby stropu | `(0, 6.67, -14)`, belki `(0, 6.4, z)`, `(0, 8.84, z)` | Szybę poszerzono do `8,0 × 52,0 m`, belki skrócono do lic wnętrza, a dźwigary dachu podzielono na odcinki `3,76 m`. |
| Pasy inkrustacji w posadzce nałożone na płytę w tej samej płaszczyźnie | `(±11.6, 0, 24)`, `(±3.6, 0, 22.2)`, `(±2.5, 0, -14)`, `(±2.95, 0, z + 1.4)` | Wycięto otwory w płycie posadzki i ułożono pasy jako osobne warstwy. |
| Drzwi, kasy i ekrany wchodzące w ściany lub wiszące bez mocowania | skrzydła `(±0.99, 1.5, z + 0.87)`, ekrany `(x, 1.68 / 1.77, z + 0.36 / -1.22)`, panel `(-3.29, 1.58, -36)` | Ustawiono skrzydła i okucia na licu ściany oraz dodano płyty nośne ekranów. |
| Brak wnęk przy drzwiach kontraktowych | `(0, 0, -40.5)`, `(0, 0, 36.5)` | Dodano wnęki z posadzką, ścianami i sufitem. Światła przy wnękach ustawiono na `floorY: 0`. |
| Spawny wrogów na linii wzroku wejścia lub w pobliżu kolizji | `(-8, 0, 15.5)`, `(8, 0, 15.5)`, `(-11.5, 0, 27.5)`, `(11.5, 0, 27.5)`, `(-1.5, 0, 0.5)`, `(2, 0, -12.5)` | Przeniesiono spawny poza linię wzroku wejścia i z dala od kolizji. |
| Okna i ekrany nad wejściem w złej wysokości lub bez podparcia | okna `(x, 1.82 → 2.235, 20.86)`, ekrany `(-8.2, 2.1, 35.74)`, `(9, 3.85, 35.74)` | Skorygowano wysokość mocowań i dodano płyty nośne ekranów w ścianie `z = 35.74`. |

Audyt po poprawkach: `node tools/levels/mapAudit.mjs run11 run13` bez błędów i ostrzeżeń.

## Przegląd wizualny (2026-12-04)

Zrzuty `tools/screens/mapInspector.mjs --shots-only` (7 arkuszy 2×2, oś główna `z = 30 … 6,8`; `artifacts/qa1204/before/run13/`). Skały, rośliny i fauna zbiorników mieszczą się w szybach, stoją na piasku i mają naturalną skalę; nie widać z-fightingu, dziur ani rozciągniętych szyldów. Szkielet wieloryba i dźwigary stropu bez przenikań. Poprawek nie było. Poza kadrem zostały boczne alkowy (nie ma ich na osi głównej).

## Dopracowanie z 23 XII 2026

Ocena przed: 8,7. Ocena po: **9**.

- Motyw `nereida` i ściany `oc_wall` (morskie płytki) zamiast prawie czarnych paneli.
- Pilastry przy portalu przesunięte: nie zasłaniają już tablicy „Strażnik głębin”.
- Mural przekroju oceanu na ścianie wejścia, pluszowe ryby na półkach sklepiku, ciemniejsze światło kas.

Mural: `python tools/textures/run11life.py <katalog z obrazami>`.

### Mechanizmy

| Id           | Wyzwalacz                                              | Skutek                                                                 |
| ------------ | ------------------------------------------------------ | ---------------------------------------------------------------------- |
| `night-show` | przycisk na ladzie kasy (−6,85; 29,6)                  | gasi i zapala hol; zgaszenie ogłusza wrogów, świecą tylko akwaria      |
| `cold-flush` | zawory na szafach filtrów (−1,35; 2,6) i (−1,6; −24,6) | mróz w tunelu od z −17,5 do −4,5 przez 6 s; odnawia się 20 s           |
| `gift-shop`  | środkowa półka sklepiku (8,9; 34,7)                    | jednorazowy zapas zdrowia i energii                                    |

### Słabe miejsca

Tunel jest prosty i ma tylko trzy osłony; ciemna guma posadzki zostaje, żeby świeciły zbiorniki.

### Dogrywka 2 (23 XII 2026)

Tył ściany hali nie jest już widoczny z tunelu: woda kończy się tuż przed nim (z = 11,8), a powłoka zbiornika (`aquariumView.ts`) zakrywa obrys geometrii stojącej za wodą.
