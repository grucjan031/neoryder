# Run14 — Panoptykon, korporacyjny blok penitencjarny

„Twój czas należy do firmy”. Nocny blok C-14 jest jednym wielkim wnętrzem:
dyżurka pośrodku, trzy poziomy ludzkich gablot, bursztynowe krawędzie galerii
i zimne światło prycz. Numerowane, przeszklone cele pozwalają obserwować
mieszkańców. Firma nazywa ich podmiotami ewidencji. Jeden panel przestał
podawać puls, ale system wciąż wykazuje pełną obsadę.

**Stan odbioru: zablokowany na przeglądzie GPU.** Generator, nawigacja,
kontrakt i testy NPC są przygotowane. Nie potwierdzono progu 7,5/10:
Chromium headless shell z D3D11 kończy pracę w sandboxie komunikatem
`FATAL:mojo/public/cpp/platform/platform_channel.cc:112`, „Odmowa dostępu”.
Nie ma zrzutów ani pomiarów draw calls. Poniższe kadry są listą do odbioru,
a nie deklaracją osiągniętej jakości. Wzorce: run13 `hol-wejscie` i run11
`korytarz`. Nie używano innego backendu ANGLE ani pełnego Chrome.

## Plan trzech kondygnacji

Północ = −Z. Obwiednia wnętrza: X/Z −24…24 m. Przeszklenia cel na X = ±18;
ich tylne ściany na X = ±24. Moduł celi: 6 × 6 m, pod sufitem 4,25 m.
Środki cel od północy: Z = −15, −9, −3, 3, 9, 15. Podłogi: Y = 0 / 4,8 / 9,6.
Przeszklenie ma 16 cm grubości, 3,95 m wysokości i stalowe ramy z pionowym
ryglem, numerem, panelem statusu oraz szczeliną na tacę. Nie ma krat.

```text
PARTER / Y=0                  Z=-24
             +----------------EXIT----------------+
             |         pełna ściana śluzy          |
       X=-24 |01|                         |07| X=24
             |02| S↑                   ↑S |08|
             |03|       T       T         |09|
       X=-18 |==|        +-----+        |==| X=18
             |04|       |  D  |        |10|
             |05|       +-----+        |11|
             |06| S↑    T       T    ↑S |12|
             |        K           K        |
             +---------------ENTRY----------------+
                            START (0,0,21)
                 Z=24 / pełna ściana wejścia

== szkło pancerne    D dyżurka    T stoły stołówki
S schody w otwartym atrium, X=±10,1    K wysoka osłona
```

```text
GALERIA 01 / Y=4,8
             +------------------------------------+
             |          galeria północna           |
             |13| g |                       | g |19!|
             |14| g | S↑                 ↑S | g |20 |
             |15| g |                       | g |21 |
             |16| g |-spocznik-    -spocznik-| g |22 |
             |17| g |        PUSTKA         | g |23 |
             |18| g | S↓      D          ↓S | g |24 |
             |          galeria południowa         |
             +------------------------------------+
g pas galerii X=±12…±18; obwód zamknięty na Z=±18…±24
19! martwy więzień; S↓ schody z parteru, S↑ na galerię 02
```

```text
GALERIA 02 / Y=9,6
             +------------------------------------+
             |          galeria północna           |
             |25| g | S↓                 ↓S | g |31|
             |26| g |-spocznik-    -spocznik-| g |32|
             |27| g |                       | g |33|
             |28| g |        PUSTKA         | g |34|
             |29| g |   siatki poniżej      | g |35|
             |30| g |                       | g |36|
             |          galeria południowa         |
             +------------------------------------+
         pełny dach z żebrami i listwami: Y=14,4…14,9
```

## Strefy i walka

| Strefa             | Obszar                         | Rola, wyposażenie i osłony                                                                                                                                                          |
| ------------------ | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Atrium             | X −12…12, Z −18…18, Y 0        | Cztery stalowe stoły z przytwierdzonymi siedziskami i tacami, dwa wysokie moduły techniczne przy wejściu. Obejście dyżurki z każdej strony. Linie ostrzału z obu galerii na parter. |
| Dyżurka / centrala | X/Z około ±3,4, Y 0…7,9        | Pełny stalowy cokół do Y 2,8, pas szyb pancernych na Y 3,15…5,25, konsole i monitory, szeroki daszek, antena z białą lampą. Dekoracja, bez wejścia dla gracza.                      |
| Galerie boczne     | X −18…−12 oraz 12…18, Z −18…18 | Na każdym poziomie dwie osłony na stronę: szafy stalowe 1,4 m wysokości. Przejście między osłoną a poręczą pozostaje szerokie.                                                      |
| Galerie poprzeczne | X −12…12, Z −24…−18 oraz 18…24 | Zamykają obwód obu pięter. Tablice bloku i poziomów. Balustrady przy pustce, pełne ściany zewnętrzne.                                                                               |
| Cele               | X −24…−18 oraz 18…24, Z −18…18 | 36 zamkniętych wnętrz. Prycze, półki, pościel, umywalnia, mały blat z tabletem. Kosmetyczne postacie za nieprzekraczalną szybą.                                                     |
| Wejście / wyjście  | (0; 24) / (0; −24), Y 0        | Otwór kontraktowy 4 × 3 m, stalowe ościeża i bursztynowe rygle. Ściany z drzwiami są pełne, bez szkła. Dwuskrzydłowa śluza wejściowa za progiem.                                    |

Dwanaście punktów posiłków: `(±15, Y, −15)` oraz `(±15, Y, 9)`, dla
każdego Y = 0 / 4,8 / 9,6. Każdy punkt jest osiągalny od startu i co najmniej
10 m od niego w rzucie poziomym. Dyrektor utrzymuje najwyżej ośmiu wrogów.
Punkty schematu areny A/B/C leżą odpowiednio na parterze i obu galeriach.

## Przejścia pionowe i zabezpieczenia

Dwa niezależne zespoły schodów na X = ±10,1 m, szerokość 3,2 m:

| Bieg  | Początek (Y; Z) | Koniec (Y; Z) | Spocznik                                      |
| ----- | --------------- | ------------- | --------------------------------------------- |
| 0 → 1 | (0; 12)         | (4,8; 2)      | Y 4,8, Z 0…2, połączony bocznie z galerią     |
| 1 → 2 | (4,8; 0)        | (9,6; −10)    | Y 9,6, Z −12…−10, połączony bocznie z galerią |

Każdy bieg to 30 widocznych stopni z jasnymi noskami oraz gładka niewidoczna
kolizja o nachyleniu 25,64°, bez zatrzymywania kapsuły na każdym stopniu.
Kolizja i nawigacja używają tego samego bloku rampy. `pr_stair_flight` jest
wyłącznie wyglądem biegu. Boczne policzki i poręcze biegną zgodnie z nachyleniem.
Balustrady galerii mają 1,2 m wysokości; przerwy występują przy właściwych
spocznikach danego poziomu. Szkło wypełnienia pozostawia możliwość strzału
ponad poręczą. Siatki łapiące na Y = 4,1 i 8,9 m wiszą w pasach X ≈ ±6,6;
nie zasłaniają całej pustki ani schodów. Siatki są dekoracyjne.

Test `run14Navigation.test.ts` sprawdza trasę w obie strony do posiłków,
wyjścia i próbek całego obwodu na każdym piętrze, oba ciągi schodów oraz
36 kolizyjnych frontów i pełne ściany śluz.

## Więźniowie i obecność człowieka

Ten sam model i rig co w kryjówce: `npc_civilian.glb` + `npc_anims.glb`,
ładowane przez współdzielone `npcAssets`. Osobne klony szkieletów, warianty
strojów łupkowy / oliwkowy / piaskowy, koszula albo bluza z kapturem,
dwa odcienie skóry. Hash identyfikatora oraz seeda runu ustala fazę i wariant
kosmetyczny. Nie ma encji cywila, hitboxu, HP, zdarzeń ani wpływu na `Rng` runu.

| Poza                       | Cele                   |
| -------------------------- | ---------------------- |
| Siedzi na krawędzi pryczy  | 01, 11, 18, 22, 29, 33 |
| Spaceruje w małym kole     | 02, 12, 13, 23, 30, 34 |
| Stoi przy szybie           | 03, 07, 14, 24, 25, 35 |
| Leży na pryczy             | 04, 08, 15, 26, 36     |
| Ćwiczy przy tylnej ścianie | 05, 09, 16, 20, 27, 31 |
| Opiera się o ścianę        | 06, 10, 17, 21, 28, 32 |
| Leży martwy na podłodze    | 19                     |

Siedzenie i spacer korzystają z klipów `Sitting_Idle_Loop` / `Walk_Loop`,
ćwiczenia z `Push_Loop` (praca ramion przy ścianie). Pozostałe pozy bazują
na `Idle_Loop`, z obrotem korpusu lub modyfikacją kości. Test renderu ładuje
rzeczywiste GLB, porównuje ruch po sekundzie i sprawdza brak dryfu kości
po wielokrotnym renderowaniu tej samej chwili. Własne geometrie postaci
nie zastępują mieszkańców kryjówki.

## Cela 19 — brak odczytu

Pierwsze piętro, północno-wschodnia cela: środek `(21; 4,8; −15)`.
Ciało przy `(20,4; 5,09; −14,1)`, leży na podłodze, niesymetrycznie
skręcone ramię, podkurczona noga i przechylona głowa. Czas animacji stały,
bez oddechu i kołysania. Brak krwi i gore.

Obok przekrzywiona prycza, rozsypane arkusze i porzucona torba. Panel statusu
oraz większy bursztynowy znak pokazują **„BRAK ODCZYTU FUNKCJI ŻYCIOWYCH”**,
ostatni sygnał 02:14, interwencja oczekuje. Miganie jest realizowane przez
istniejący renderer szyldów z obsługą ustawień dostępności; nie ma czerwieni.
Kompozycja jest skierowana ku wschodniej galerii Y 4,8. Widoczność i siłę
momentu trzeba jeszcze potwierdzić w kadrach `martwy-galeria` / `martwy-blisko`.

## Easter eggi

| Odkrycie                        | Miejsce                                       | Powiązanie                                                                                                                                                 |
| ------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Odpowiedź poza kluczem          | Zachodnia galeria Y 4,8, przy celi 14, Z −8,7 | Transfer ucznia 01-B z Akademii Kurogane na piętrze 64. Stypendium zamienione na pobyt. Powraca polecenie o trzech rzeczach zawdzięczanych firmie z run11. |
| Wyjazd resocjalizacyjny Nereida | Wschodnia galeria Y 9,6, Z 9                  | Afisz oceanarium z run13: wycieczka odwołana, bilety ważne do końca kary. Slogan o pozostawieniu szyby nabiera innego znaczenia.                           |
| Nie w raporcie                  | Wschodnia galeria Y 4,8, przy celi 19, Z −14  | „Szafka 19 → okaz 19 → cela 19”. Ciąg śladów z run11 i run13 zamienia numer ewidencji w konkretną osobę.                                                   |

## Potok, zasoby i paleta

```text
node tools/arenas/run/_run14Models.mjs
python tools/textures/run14.py
node tools/arenas/run/run14.mjs
python tools/screens/run14Shots.py --angle d3d11
```

`run14.json` pochodzi wyłącznie z generatora. Podział: `_run14Kit.mjs`
(architektura), `_run14Rooms.mjs` (wyposażenie i więźniowie), `_run14Dress.mjs`
(tablice, światła i kadry). Osiem własnych GLB `pr_*`, geometria łączona według
materiałów, pomiary dopisywane tylko dla nowych modeli w `mapModelBounds.json`.
Tekstury: 36 numerów cel, 10 tablic/atlasów w `decals/pr_*.webp`, jedna kopia
alarmu w `signs/pr_alarm.webp`. Wszystkie powstają lokalnie z geometrii/Pillow.

Beton bunkrowy, grafitowa stal, gumowane galerie, chłodne jasne panele cel,
bursztynowe poręcze i ciepła biel opraw. Bez czerwieni, cyanu i magenty
w otoczeniu. Profil `prison` usuwa opady i panoramę, zachowuje chłodną bazę
i kontrast z bursztynem. Oświetlenie: 16 źródeł z istniejącym budżetowaniem
aktywnych świateł. Drony (3) i kamery (18) są rekwizytami kosmetycznymi.

Wspólny kod zmieniony tylko w podpięciu schematu, cyklu życia/renderu i komendy
debug w `RoomScene` oraz rozpoznawaniu prefiksu modeli `pr_`. Brak zmian innych map.
Nakładki EN: nazwa pokoju i profil pogody. Test `mapAudit` ma nowy pusty wpis
baseline `run14`, bez zmiany limitów istniejących map.

## Kadry do odbioru i wydajność

Wszystkie mają seed `shots`, czas dekoracji 12 s. FOV i pozycje pochodzą
z eksportu `shots`. Skrypt zapisuje tylko PNG i `metrics.json` do
`artifacts/maps/run14/`; diagnostyka Chromium trafia do `%TEMP%`.

| Kadr                    | Co sprawdzić                                                         | Ocena                     |
| ----------------------- | -------------------------------------------------------------------- | ------------------------- |
| `atrium-parter`         | Trzy czytelne poziomy, hierarchia dyżurki i cel, otwarta oś walki    | Nieoceniony — blokada GPU |
| `atrium-gora`           | Pionowy dystans, stoły i osłony poniżej, czytelność balustrad/siatek | Nieoceniony — blokada GPU |
| `galeria-cele`          | Rytm numerowanych stalowych frontów, przezroczystość szkła           | Nieoceniony — blokada GPU |
| `wiezien`, `wiezien-t1` | Model kryjówki, kontakt z pryczą, ruch po 1 s                        | Nieocenione — blokada GPU |
| `martwy-galeria`        | Ciało zauważalne z osiągalnej galerii, czytelny alarm                | Nieoceniony — blokada GPU |
| `martwy-blisko`         | Bezruch, asymetryczna poza, rozsypane przedmioty, bez gore           | Nieoceniony — blokada GPU |
| `drzwi`                 | Pełna ściana, stalowa śluza, oznaczenia instytucji                   | Nieoceniony — blokada GPU |
| `dyzurka`               | Przeszklony pas nadzoru, monitory, antena i bryła cokołu             | Nieoceniony — blokada GPU |
| `eg-akademia`           | Czytelność transferu ucznia i odniesienia do run11                   | Nieoceniony — blokada GPU |
| `eg-nereida`            | Czytelność plakatu i kontrast z więzienną scenerią                   | Nieoceniony — blokada GPU |
| `eg-cela19`             | Czytelność ciągu numeru 19                                           | Nieoceniony — blokada GPU |

**Draw calls / FPS / trójkąty kadru: niezmierzone.** Statyczne koszty modeli
nie zastępują `__neoryder.query('renderInfo')` po rzeczywistym renderze.
Próg odbioru każdego kadru wynosi 7,5/10; potrzebne są zrzuty, krytyczne
porównanie ze wzorcami i ewentualna iteracja oświetlenia/kompozycji.

Do ręcznego testu w 30 s: `?scene=room-test&room=run14&seed=shots`, `god on`,
`run clear`, następnie `tp 15 -14 270 0 4.8` (cela 19),
`tp 15 0 90 0 9.6` (górna galeria). Sprawdź płynność schodów, ostrzał w dół,
obejścia osłon, przenikanie szkła i siłę sceny z ciałem. `inmates time 12`
i `inmates time 13` pozwalają porównać ruch niezależnie od czasu klatki.

## Wyniki kontroli w sandboxie

- Dwa uruchomienia `node tools/arenas/run/run14.mjs`: identyczny SHA-256
  `5B651B08081D223A13EB23AB3B58659B4BDA259743A68ECCC59D8C2B68708993`.
- Wymagany zestaw Vitest wraz z `run14Inmates.test.ts`: **334 zaliczone,
  2 nieudane**. Oba błędy są w `localizationCoverage.test.ts`:
  `spawnSync C:\Program Files\nodejs\node.exe EPERM`.
- Po ostatniej korekcie geometrii: wszystkie 3 testy nawigacji, 4 testy NPC
  i test baseline run14 ponownie zaliczone (8/8; pozostałe testy audytu
  pominięte przez filtr nazwy).
- Bezpośrednie `node tools/i18n/coverage.mjs --lang en --json`:
  0 braków, 0 osieroconych pól.
- `npm run typecheck`, `npm run lint`, produkcyjny build Vite oraz
  `git diff --check` poza zastanymi zmianami `graphify-out`: zaliczone.
  Ostatnie korekty generatora dodatkowo przeszły ESLint i ponowny build.
- Pełny audyt danych run14: **0 błędów, 6 ostrzeżeń, 42 informacje**.
  Ostrzeżenia to po dwie reguły o zawieszeniu dla trzech dronów, które celowo
  unoszą się w atrium. Siatki mają pionowe zawiesia do dachu. Audyt nie
  raportuje już pokrywających się lic różnych materiałów.
- Próba zrzutów wyłącznie D3D11: nieudana z powodu błędu dostępu Mojo.
  Przegląd jakości, obrazowy dowód animacji i pomiar draw calls pozostają
  do wykonania poza tym sandboxem.
- Pełnych `npm run check` i `npm run e2e` nie uruchamiano zgodnie z briefem;
  odbiór i review Architekta pozostają otwarte.

## Przebudowa z 23 XII 2026 (ma pierwszeństwo przed opisem powyżej)

Ocena przed: 7,5 po ponownym obejrzeniu (wszystko w jednym granacie, puste narożniki galerii, dyżurka jak pudełko). Ocena po: **9**.

- **Wieża nadzoru** (`pr_tower`, 12,6 m) zamiast niskiej dyżurki: kabina strażników i mechaniczne Oko nad blokiem. Dookoła kabiny biegnie pomost na Y 4,8 z trzema kładkami: do obu klatek schodowych i do galerii północnej. To nowa, krótka i odsłonięta trasa przez środek mapy.
- **Kolor kondygnacji:** parter zielony, galeria 01 w ochrze, galeria 02 fioletowa (lamperie, słupy, czoła galerii, wnętrza cel).
- **Dwanaście pomieszczeń w narożnikach** z szyldami: depozyt, łaźnia, sanitariat, pralnia; czytelnia, siłownia, izba chorych, sanitariat; warsztat, kaplica lojalności, sala resocjalizacji, skład straży.
- Pokoje na wszystkich kondygnacjach mają lamperię na czterech ścianach (sanitariaty kafel do 2,2 m), rury i koryto kabli oraz wyposażenie ścian pod funkcję: ściana ekranów w resocjalizacji, tablica narzędzi w warsztacie, mównica i trzy rzędy ławek w kaplicy, worek i lustro w siłowni, parawan i apteka w izbie chorych.
- **Murale** firmy i rysunki więźniów, emblemat Oka na posadzce holu.
- Cele, więźniowie, cela 19, schody, spawny i zagrożenia bez zmian. Stożki lamp usunięte.

Modele: `tools/blender/sets/pr_heroes.py` (astra). Szyldy, emblemat i murale: `python tools/textures/run14rooms.py <katalog z obrazami>`. Układ: `_run14Life.mjs`.

### Mechanizmy

| Id               | Wyzwalacz                                                                      | Skutek                                                                    |
| ---------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `shock-floor`    | rozdzielnica na pomoście wieży albo na module przy wejściu (−14,4; 18,7)       | posadzka atrium razi prądem 3,5 s (16 × 22 m); odnawia się 20 s           |
| `transport-cage` | dźwignia na pomoście albo przy wejściu (14,4; 18,7), albo strzał w wciągarkę   | klatka transportowa spada na emblemat Oka i zostaje jako osłona           |
| `guard-locker`   | szafki w składzie straży, galeria 02 (23; −20,6)                               | jednorazowy zapas zdrowia i energii                                       |

### Słabe miejsca

Dolna część wieży jest ciemna. Środek galerii bocznych poza osłonami pozostaje pusty, żeby nie zwężać przejść.
