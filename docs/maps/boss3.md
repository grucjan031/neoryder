# boss3 — Laboratorium projektu GOLIAT

Trzecia mapa z puli bossów runu (`roomPools.boss` w Kurogane i Bulwarze). Tajna hala eksperymentów
medycznych Kurogane Arms. Boss: **GOLIAT** (`goliat`), opis w `docs/systems/enemies.md`.
Test: `?scene=room-test&room=boss3&debug=1`, w konsoli `god`, `boss respawn`,
`boss pattern swipe|charge|leap|wave|fan|summon`, `boss phase <1–3>`.
Zrzuty do oceny: `node tools/screens/boss3Shots.mjs [katalog] [filtr]`.

## Układ (`tools/arenas/run/boss3.mjs` → `src/data/rooms/boss3.json`)

Hala 60 × 52 m, strop 12 m, wejście od południa (+Z).

- **Północ:** Komora Zero, rozerwana od środka; można do niej wejść po rampie. Obok serwerownia
  i trzy cele wcześniejszych obiektów.
- **Boki:** osiem zbiorników z uśpionymi klonami (ta sama bryła co boss, rzadsza siatka).
- **Środek:** krąg pola prób pod robotem chirurgicznym, sześć żelbetowych filarów 2,4 m. Filar
  zatrzymuje szarżę i ogłusza bossa.
- **Południe:** pomost na 4,6 m z dwoma biegami schodów i sterownią; pod nim sala zabiegowa
  i analityka. GOLIAT mieści się pod pomostem.
- Dziewięcioro naukowców (`scientist`) reaguje jak inni cywile i ucieka do `hideSpots`.

Pokój nie ma fal: kończy go śmierć bossa. Żołnierze to obstawa z początku walki i wezwania.
Silnik świeci ośmioma najbliższymi lampami, dlatego jest ich mało i mają duży zasięg.

## Modele i tekstury

Modele `gol_*`: `node tools/arenas/run/_boss3Models.mjs [model…]`. Klony powstają z
`tools/models/goliatLow.glb` (`python tools/models/goliat.py 0.13 tools/models/goliatLow.glb`).
Tekstury `gol_*`: `python tools/textures/gol.py` (posadzka, skóra, ściana i beton z Codexa, reszta
obrazów z ComfyUI skryptem `comfyGol.py`, szyldy i godło proceduralnie).
