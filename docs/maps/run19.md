# run19 — biosfera Eden-7

Jedna sala w geodezyjnej sferze ze szkła (promień 33,6 m, szczyt 39,6 m): palmiarnia nad nocnym miastem.
Podgląd: `?scene=map-walk&map=run19&debug=1`, walka: `?scene=room-test&room=run19`.

## Układ (północ = −Z, wyjście)

- **Środek:** płytkie jezioro (można w nim brodzić), wyspa z Drzewem Zero i skalny wodospad.
- **Kładka** na 2,9 m nad jeziorem; z obu stron podest i dwie rampy, więc tworzy pętlę.
- **Dwa kręgi ścieżek** (promień 17 i 26 m) łączą cztery skosy i aleje od śluz.
- **Dżungla:** palmy, bambus, bananowce, paprocie, kwiaty, grzyby, ławki, tablice, terraria.
- **Życie:** zwiedzający, cztery węże, osiem pająków, jedenaście chrząszczy i siedem rojów motyli
  (`docs/systems/fauna.md`).

## Źródła

Generator: `tools/arenas/run/run19.mjs`, `_run19Biosphere.mjs`. Rośliny rozstawia `jungle()` z hashu:
omija ścieżki, jezioro, kładkę, śluzy i wyposażenie. Modele `bio_*`: `_run19Models.mjs`. Tekstury:
`tools/textures/bio.py`, `bio-prompts.json` (trzy obrazy z Codexa, tablice proceduralne).
Pogoda i motyw: `biosphere`. Testy: `run19Navigation.test.ts`, `fauna.test.ts`.

Ocena własna na podstawie zrzutów: 8,5/10. Mapa jest w pulach `roomPools` obu sektorów
(użytkownik zgodził się na automatyczną akceptację map powyżej 7,5/10). Płynność na
prawdziwej karcie graficznej i przebieg walki nie były sprawdzane.
