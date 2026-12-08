# boss1 — Wnętrze symulacji

Pierwsza mapa z puli bossów runu (`roomPools.boss` w sektorach: `boss1`…`bossX`, losowane jak
zwykłe pokoje). `bossRoom` („Sala zarządu Kurogane”) zostaje wyłącznie dla misji m06.
Test: `?scene=room-test&room=boss1&debug=1` (`god`, `boss phase 2|3`, `boss pattern <rodzaj>`).
Zrzuty do oceny: `node tools/screens/boss1Shots.mjs` → `artifacts/maps/boss1/`.

## Koncepcja

Abstrakcyjne wnętrze symulacji: jedno duże, okrągłe pomieszczenie bez ścian, z poczuciem
bezkresu. Gracz stoi na platformie z heksów zawieszonej w pustce. Pod nim i nad nim siatka
ciągnie się po horyzont, dookoła krążą megastruktury z linii, pierścienie orbitalne,
strumienie danych i monolity. Nad środkiem areny wisi rdzeń symulacji.

## Układ i kolizje (`src/data/rooms/boss1.json`)

- Promień areny 20 m (`simulation.arenaRadiusM`), heksy o promieniu 1,25 m.
- Kolizja: niewidoczna podłoga 46×46 m i 24 niewidoczne segmenty ściany na promieniu ~21 m.
- Start gracza (0, 15), boss (0, −8), 6 punktów spawnu na pierścieniu 12 m (przywołania i teleport).
- Drzwi wejściowe mają tylko collider, a w ich miejscu rysuje się portal.
- Motyw `simulation`: brak gradientu nieba i deszczu, zamiast nich kopuła z `SimulationVoid`.

## Render (`src/render/simulationVoid.ts`, strojenie `render.simulation`)

Tylko render, bez kolizji i DOM. Elementy: kopuła nieba (tekstura + mgławica + gwiazdy),
siatka otchłani i „sufitu” podążająca za kamerą, podłoga z heksów (InstancedMesh) z
odpadającym obrzeżem, granica widoczna z bliska, megastruktury, pierścienie, rdzeń z
wiązką, monolity (3 szyki faz), woksele i strumienie glifów. Tryb `fx=lite` ogranicza
liczbę strumieni, wokseli i megastruktur.

Paleta: fiolet i błękit w fazie I, bursztyn w fazie II, zieleń z glitchem w fazie III, biel po
porażce bossa. Czerwień zostaje zarezerwowana dla bossa i jego ataków.

## Tekstury (`public/assets/textures/sim/`, źródła PNG w `tools/textures/raw/boss1/`)

Wygenerowane przez właściciela gry w Gemini, obrobione do WebP (Lanczos, niebo z
zszytymi krawędziami w poziomie):

| Id                   | Rozmiar   | Użycie                            |
| -------------------- | --------- | --------------------------------- |
| `sim_floor_tile`     | 1024²     | górna ściana heksu                |
| `sim_void_sky`       | 2048×1024 | kopuła nieba (equirect)           |
| `sim_glyphs`         | 1024²     | atlas glifów 8×8 strumieni danych |
| `sim_monolith_panel` | 512×1024  | przód i tył monolitów             |
| `sim_dissolve_noise` | 512²      | maska rozpadu monolitów           |

Bez tekstur wszystkie shadery mają wzór proceduralny.
