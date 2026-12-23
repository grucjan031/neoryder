# boss5 — Szczyt (Kane)

Arena szermierza Kane'a: dziki, nocny, mglisty szczyt górski nad morzem chmur. Bez budowli, lamp i szyldów.
Dane: `src/data/rooms/boss5.json`, generowane przez `node tools/arenas/run/boss5.mjs`. Zrzuty do oceny:
`node tools/screens/boss5Shots.mjs <katalog> [filtr]` (`01b-spawn-clear` pokazuje otoczenie bez bossa, `20-boss` i
`21-promo-boss-city` z Kane'em). Scena testowa: `?scene=room-test&room=boss5&debug=1`.

## Układ

- Ośmiokątna kopuła szczytu; pole walki ok. 50 m za niewidzialną ścianą (apotema 25,5 m). Kolizja podłogi jest płaska
  (y = 0), a siatka wizualna (panorama) opada od 18 m ku krawędzi (0,2 m przy ścianie, 2,2 m na krawędzi za nią) i ma
  mikrorzeźbę ±0,13 m. Dekoracje stoją na wysokości kopuły (`dome()` w generatorze = `domeHeight()` w
  `src/render/mountainLayout.ts`, test `boss5Room` pilnuje zgodności).
- Osłony tylko naturalne, modele z Blendera `nat_*` (obwiednie: `node tools/arenas/run/_natBounds.mjs`):
  8 wysokich (skałki `nat_tor_a/b/c`, 2,8–3,9 m; zatrzymują błyskawicę) i 6 niskich (progi `nat_ledge_a/b`,
  głaz `nat_boulder_b`). Do tego rumosz (`nat_scree_patch`), zaspy po zawietrznej stronie skał, kosodrzewina
  (`nat_pine_a–d`) w skupiskach i pierścieniu przy krawędzi, wielkie skałki na krawędzi kopuły jako sylwetki.
- Światło: bez lamp. Światło kluczowe sceny pada od księżyca (kierunek z tekstury nieba, min. 26° wzniesienia),
  łuna miasta na chmurach. Śnieg na wierzchach skał daje pokrycie śniegiem z pogody `summitFog`.

## Panorama górska

`panoramaKind: "mountain"` (motyw `summit`, pogoda `summitFog`) włącza `src/render/mountainPanorama.ts`
(tylko render, liczby w `tuning.mountain`):

- murawa kopuły (materiał PBR: kafle murawy, piargu i śniegu mieszane wg szumu, zagłębień i strony zawietrznej) i
  ok. 5000 kęp trawy kołysanych wiatrem,
- zbocze od krawędzi kopuły w dół do morza chmur, morze chmur (dwie warstwy `cloud_sea`) z łuną w stronę miasta,
- pasma mgły: wokół i pod szczytem, przelewające się przez krawędź na arenę oraz niskie smugi nad polem walki,
- megamiasto w jednym kierunku (`cityYawDeg`): dwa pasy z tekstur `summit/city*` (paralaksa), kłęby chmur u
  podnóża, łuna,
- kopuła nieba: tekstura nieba, gwiazdy i ostra tarcza księżyca w shaderze; `skyGradient` motywu = 0,
- pas mgły na horyzoncie (`horizonHaze`, `horizonHazeDeg`) wspólny dla nieba i morza chmur: chowa prostą krawędź
  siatki chmur, ku miastu rzednie.

## Tekstury

`python tools/textures/summitTextures.py` kopiuje kafle Codexa z `public/assets/textures/summit/` do
`surfaces/sum_*` (granit, murawa, piarg, śnieg, igły) i dopisuje manifest. Kolory zastrzeżone (czerwień, cyan,
magenta) nie występują w otoczeniu.

## Do zrobienia

- Nowe niebo `summit/sky.webp` (4096×2048, pełna equirect, miasto wpieczone przy u ≈ 0,29, księżyc przy u ≈ 0,69):
  przełączyć shader z `sky_wide` na `sky` (horyzont v = 0,5, zakres 180°), wyliczyć `skyYawDeg` tak, by wpieczone
  miasto wypadło na `cityYawDeg` (albo usunąć pasy `city*`), ustawić `skyMoonU/V` na księżyc z obrazu,
  usunąć `sky_wide.webp` i jego budowanie w `summitTextures.py`.

## Przebudowa, grudzień 2026

- Kane dosięga gracza także na szczytach skał: teleportem w każdej fazie, kulami w fazach 1–2, deszczem kolców w fazie 3.
- Światło ostrza bierze się z puli o stałej liczbie świateł (`src/render/steadyLights.ts`), bez przycięć przy zniknięciu.
- `tests/unit/bossDuelRooms.test.ts`: wszystkie fazy i wzorce na prawdziwej arenie, granice, koniec walki.
- Skraj szczytu za ścianą jest poszarpany: `rimRelief` w `mountainLayout.ts` (`tuning.mountain.rimCragM`, `rimCragFadeM`),
  lustro w generatorze (`DOME.crag`), a na krawędzi stoją nieregularne gromady skał, śniegu i kosodrzewiny.
