# boss6 — Jaskinia Twina

Arena Twina: naturalna jaskinia krasowa, ukryta baza zbuntowanego Rezonanta. Mokra skała, nacieki, żwir z kałużami,
sprzęt pośrodku i pod ścianami, pół-mrok rozjaśniony lampami roboczymi, monitorami i wąską szczeliną w stropie.
Dane: `src/data/rooms/boss6.json`, generowane przez `node tools/arenas/run/boss6.mjs`. Modele:
`node tools/arenas/run/_boss6Models.mjs [model…]` (bez argumentów wszystkie `cave_*`; zapisuje GLB do
`public/assets/models/city/` i obwiednie do `src/data/render/mapModelBounds.json`). Zrzuty do oceny:
`node tools/screens/boss6Shots.mjs <katalog> [filtr]` (własny serwer vite na wolnym porcie; `20-boss` z Twinem).
Scena testowa: `?scene=room-test&room=boss6&debug=1`. Test: `tests/unit/boss6Room.test.ts`.

## Układ

- Elipsa ok. 43 × 38 m (`CAVE` w `tools/arenas/run/_boss6Cave.mjs`), ściany do 6,2 m, sklepienie do 12,8 m.
  Powłoka `cave_shell` to jedna siatka z szumu (ściany z półkami i żłobieniami, sklepienie, dno z żwirem,
  kałuże, strużka i ubity szlak), barwy wierzchołków dają AO, wilgoć i przebarwienia (wapień, żelazo, mleko wapienne).
- Kolizja: płaska podłoga y = 0, 120 odcinków ściany po `collisionRadius()`, bryły kolumn, stalagmitów i głazów.
- Osłony naturalne: 4 kolumny naciekowe, 9 stalagmitów, 5 głazów (`_boss6Layout.mjs`). Środek (ok. 9 m) wolny pod
  dashe i teleporty bossa; boss startuje w (0, −5), gracz w tunelu wejściowym (0, 18).
- Strefy sprzętu: baza na północy (pomost kratowy, biurko z monitorami, ściana monitorów, konsola łączności, szafy
  serwerowe, agregat, skrzynki, regał), skład na zachodzie (skrzynie pod plandeką, walizy, beczki, słupy
  treningowe), warsztat na wschodzie (stół, prycza, skrzynka zasilania), wylot tunelu na południu (właz z drzwiami,
  stalowe łuki obudowy).
- Kable główne po dnie od agregatu do bazy, girlandy żarówek między kolumnami i ścianą, taśmy LED na skale
  (`cave_led_strip_a–c`, bursztyn/ciepła biel).

## Światło i pogoda

Motyw `cave` (bez panoramy i deszczu), pogoda `caveDamp` (mgła, kurz, krople, wilgotne refleksy). Lampy robocze
bursztyn/ciepła biel, poświata monitorów zielona/biała, szczelina w stropie: smuga `lightShaft` #3d7bff i chłodne
światło nad kałużą z kroplami. Kolory zastrzeżone (czerwień, cyan, magenta) nie występują w otoczeniu
(test `boss6Room`).

## Tekstury

`python tools/textures/caveTextures.py` kopiuje kafle Codexa z `public/assets/textures/cave/` do `surfaces/cav_*`
(skała, naciek, dno, krata, plandeka, kable) ze wzmocnionym kontrastem i dopisuje manifest. Materiały
`cave_rock`, `cave_rock_wet`, `cave_flowstone`, `cave_floor` używają barw wierzchołków (`vertexColors`), więc
nadają się tylko do modeli z atrybutem koloru (powłoka), nie do bloków.

## Czytelność bazy

Światła bazy mają w danych `priority` (6–8; pole opcjonalne `cityLightSchema`, opis w `docs/systems/city.md`), więc
w puli 8 świateł wygrywają z bliższymi girlandami: baza jest oświetlona także oglądana ze środka areny. Niezależnie od
puli świecą emisyjne akcenty: większe ekrany (ściana 3 × 2 po 0,92 m), listwy LED ram, szaf serwerowych i krawędzi
pomostu, latarnia w namiocie (`cave_tent`).

## Dno

Ciemne mokre plamy z jaśniejszą obwódką, promieniste zacieki ku kałużom, błyszczące koryto strużki (osobna wstęga),
ubity szlak, rumosz i drobny gruz u ścian. Kładki (`cave_duckboard`) od pomostu w stronę środka, palety
(`cave_pallet`) pod agregatem i skrzyniami, wiązki kabli `cave_cable_bundle_a/b` (tekstura `cav_cables`) od agregatu
do pomostu i za szafy.

## Do zrobienia

- `cave_shell.glb` ma ok. 3,5 MB po decymacji meshoptimizer (błąd bezwzględny 8–30 mm); dalsze odchudzenie: mniej
  rumoszu albo niższe `NTH`.
- Kafle `rock_normal`/`floor_normal` od Codexa nie są używane (shader miejski bierze wypukłość z luminancji).

## Przebudowa, grudzień 2026

Mechanizmy (`tools/arenas/run/_boss6Life.mjs`):

- `stalactite-1…3`: kępy z kryształami (`cave_stalactite_drop`) pod sklepieniem; jedno trafienie zrzuca kępę, która
  miażdży i zostaje jako osłona wbita w dno.
- `pool-shock`: dźwignia na skrzynce przy bazie albo przy warsztacie puszcza prąd w kałużę pod szczeliną (4 s).
- `camp-generator`: rozłącznik na agregacie gasi światła jaskini na 6 s i ogłusza Twina.

Światło: girlanda nad środkiem (natężenie 30, `priority` 7) jest głównym światłem pola walki, taśmy LED świecą 4,2 m od
skały z siłą 15 (biała) i 20 (bursztyn), bo bliżej przepalały ścianę w białe łaty.
Światła ostrzy Twina i jego połowy pochodzą z puli `src/render/steadyLights.ts` (4 od pierwszej klatki).
Przebieg walki pilnuje `tests/unit/bossDuelRooms.test.ts`.
