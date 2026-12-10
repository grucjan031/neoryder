# Metro

Kursujące składy w pokoju (`RoomDefinition.metro`). Pierwsza mapa: run16.

- **Rozkład** jest czystą funkcją czasu pokoju (`metroState` w `src/world/metro.ts`): pociąg
  zatrzymuje się co 60 s i odjeżdża po 15 s. Tory mają osobne `firstStopS`, więc na run16
  perony obsługiwane są na zmianę, co 30 s. Liczby w `tuning.metro`.
- **Fazy:** `away` → `arriving` → `stopped` → `departing`. W `away` skład jest za końcem tunelu,
  bez kolizji i bez rysowania; powrót na początek trasy odbywa się poza widokiem.
- **Drzwi** otwierają się tylko na postoju, od strony peronu. Do wagonu można wejść i użyć go
  jako osłony. Gracza, który zostanie w środku, zamykające się drzwi odstawiają na peron
  naprzeciw najbliższych drzwi (`metroEjected`, komunikat w HUD), bez obrażeń.
- **Torowisko:** jadący skład rani gracza za 60 i odstawia go na peron. Wróg strącony na tory
  ginie. Pas między torami jest dla gracza bezpieczny. AI nie wyznacza tras przez tory.
- **Widok** (`src/render/metroView.ts`): model GLB z węzłami `doors_left` i `doors_right`, tablice
  z odliczaniem (`metro.boards`). Wymiary składu dla kolizji i modelu: `src/data/metro/train.json`.
- **Model:** przód w +X, peron po +Z; tor o kierunku −1 używa tego samego modelu obróconego o 180°.
- **Debug:** `metro time <s>` przewija rozkład, `query('metro')` zwraca stan składów.
  Scena: `?scene=map-walk&map=run16&debug=1`, potem `metro time 10` (wjazd na peron 1).

Testy: `tests/unit/metro.test.ts`.
