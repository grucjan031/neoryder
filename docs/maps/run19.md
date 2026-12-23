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

## Przebudowa, grudzień 2026

- Błąd: żebra i szkło kopuły przechodziły przez środek obu śluz; teraz kończą się na obudowie śluzy.
- Śluzy: zamiast wypalonej białej płyty wręgi, ciemna lamperia, dysze odkażania, akta projektu Eden i ostrzeżenia.
- Tablice miały puste rewersy widoczne z wejścia; dwa terraria stały w lampach wzrostowych.
- Mechanizmy: jezioro pod prądem (dwie szafki), mgła chłodząca nad zachodnim kręgiem, tryb nocny, wisząca wyspa ogrodu do zrzucenia.
- Ocena: bezsensy 1,9; detal 1,8; nastrój 1,9; czytelność 1,6; charakter 1,8.
- Kolizja kopuły: 144 krótkie odcinki do 14 m i zamknięcie nad śluzami. Długie skośne bryły robiły przy ścianie miejsca
  poza zasięgiem wrogów, a dach śluzy pozwalał wyjść poza kopułę podwójnym skokiem ze zrywem.
