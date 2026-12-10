# Fauna pokoju

Żywe dekoracje z pola `fauna` w danych pokoju. Są wyłącznie renderem: nie mają kolizji, nie atakują
i nie wpływają na symulację. Ruch zależy tylko od danych i czasu, bez losowości.

| `kind` | Zachowanie | Pola |
|---|---|---|
| `snake`, `spider`, `beetle` | Wychodzi z kryjówki, przechodzi trasę `path`, znika na `pauseS` i wraca w drugą stronę | `path`, `speedMps`, `pauseS`, `offsetS`, `scale`, `color` |
| `butterfly` | Rój krążący wokół `center` w półosiach `range` | `center`, `range`, `count`, `speed`, `scale`, `color` |
| `waterfall` | Spadające strugi od górnej krawędzi, lico +Z przed obrotem `yaw` | `position`, `yaw`, `widthM`, `heightM`, `count` |

Zasady dla autora mapy:
- Początek i koniec trasy ukryj w roślinach, bo tam zwierzę się pojawia i znika.
- Kolor pochodzi z zamkniętej palety `faunaColor`: bez czerwieni, cyanu i magenty.
- Podgląd: `?scene=map-walk&map=run19&debug=1`, komenda `fauna time <sekundy|live>`.

Test: `tests/unit/fauna.test.ts`.
