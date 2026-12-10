# run21 — Blok przy Kwiatowej, 7. piętro

Korytarz piętra w bloku mieszkalnym i cztery mieszkania, do których można wejść. Drzwi każdego mieszkania są wyrwane z zawiasami i leżą na podłodze. Generator: `tools/arenas/run/run21.mjs`, bryła i wyposażenie `_run21Block.mjs`, modele `_run21Models.mjs` (`blk_*`), tekstury Codexa `tools/textures/blk.py` + `blk-prompts.json`. Motyw i pogoda `block`.

## Układ
- Korytarz x −16…16, z −1,5…1,5, posadzka z lastryka, lampy LED (dwie migoczą). Wejście z klatki na zachodzie, wyjście ewakuacyjne na wschodzie.
- Mieszkania 8 × 7 m: pokój dzienny z aneksem kuchennym, a za ścianką sypialnia i łazienka z prysznicem.

| Mieszkanie | Położenie | Wystrój |
|---|---|---|
| 71 | x −8, północ | gracz/technik: ciemna guma na podłodze, panele akustyczne, biurko z monitorami, fotel gamingowy, błękitne światło |
| 72 | x 8, północ | starsze małżeństwo: tapeta retro, parkiet, kanapa, meblościanka, dywan, akwarium, bursztynowe światło |
| 73 | x −8, południe | rodzina: wykładzina dywanowa, łóżko piętrowe, zabawki, robot sprzątający, zielone światło |
| 74 | x 8, południe | smart-mieszkanie pracownika Kurogane: biel, lastryko, kapsuła do spania, panel sterowania, fiolet |

## Lokatorzy
Pole `state` w `civilians[]` (zob. `docs/api.md`, `docs/systems/civilians.md`):
- `dead`: ciało leży od pierwszej klatki;
- `cowering`: skulony w panice, wstaje i ucieka dopiero po `residentCalmS` spokoju.

W 71 są tylko martwi, w 73 tylko żywi, przerażeni.

## Niespodzianki
- Krasnal z pustostanu (run20) w doniczce u starszego małżeństwa.
- Akwarium z jedną rybką i tabliczką „1”.
- Konsola z pudełkiem gry NEORYDER u gracza.
- Rysunek dziecka na lodówce w 73: gość w hełmie z ostrzem plazmowym.
- Kalendarz z zakreślonym dniem w 72.

## Podgląd
`?scene=room-test&room=run21&debug=1`; zrzuty: `node tools/screens/run21Shots.mjs [katalog] [filtr]`.
