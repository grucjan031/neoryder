# boss4 — Zainfekowana symulacja (Infernex)

Arena bossa na wzór `boss1`, ale symulację zajął ognisty wirus. Dane: `src/data/rooms/boss4.json`, generowane przez
`node tools/arenas/run/boss4.mjs`. Zrzuty do oceny: `node tools/screens/boss4Shots.mjs <katalog> [filtr]`.
Scena testowa: `?scene=room-test&room=boss4&debug=1`, komenda `boss pattern <fan|charge|leap|wave|sweep|swarm>`.

## Układ

- Heksowa pustka (`SimulationVoid`, `simulation.variant: "infected"`), ale w odróżnieniu od boss1 o **sześciokątnym
  zarysie** (`outline: "hex"`, apotema 22 m, heks 1,25 m); granica i sześć ścian (po 6 krótkich segmentów) idą wzdłuż
  boków.
- Paleta ognia (`tuning.render.simulation.infected`): pomarańcz, bursztyn, fiolet i biały żar. Czerwień zostaje dla
  Infernexa i jego znaczników.
- Zamiast rdzenia i pierścieni z boss1 nad areną wisi wielki ciemny kapsyd wirusa z żarzącymi się szwami, a w oddali
  dryfuje sześć mniejszych. Linie megastruktur są ledwie widoczne.
- Otchłań wypełnia lawa (`inf_lava`) zamiast siatki; niebo (`inf_void_sky`, z Codexa) to czarna pustka pękająca ogniem
  z sylwetkami wirusów na płonącym horyzoncie.
- **Wysuwane filary** (`simulation.risers`, `src/world/risers.ts`): 10 heksów naraz wyrasta z podłogi w losowych
  miejscach spośród 231 pól (pierścień 5,5–18,5 m od środka). Każdy ma zapowiedź na podłodze (pulsujący obrys,
  1,6 s), wysuwa się w 0,7 s, stoi 6–11 s i się chowa. Wysokie (3,2 m) zatrzymują strumień ognia i toczącego się
  bossa, niskie (1 m) da się przeskoczyć. Pole zajęte przez gracza lub wroga nie rusza. Kolizja to ciało kinematyczne
  z trzech prostopadłościanów co 60°. Stałe są tylko trzy niskie stopnie przy środku (`simulation.columns`).
- Motyw `infected` (`src/data/themes/infected.json`), cztery długie światła, wejście jako portal od południa.

## Tekstury

Niebo wygenerował Codex (`tools/textures/raw/inf_void_sky.png`; wersja z ComfyUI zostaje jako `inf_void_sky_comfy.png`).
Pozostałe: lokalny ComfyUI (SDXL), `python tools/textures/comfyInf.py` generuje surowe obrazy, `--build` robi WebP do
`public/assets/textures/sim/`. Czerwienie są przesuwane do bursztynu (`calm_red`).

## Uzupełnienie z 22 XII 2026

Ocena przed: 8,5, po: **9**.

- Cztery **zarodniki wirusa** (`inf_spore`, promień 14 m, kąty 50°, 130°, 230° i 310°) po trafieniu wybuchają w promieniu 5 m i ranią także bossa. Wysuwane filary omijają ich otoczenie (203 pola zamiast 231).
- Portal wejścia otacza kolczasta brama `inf_gate`.
- Modele: `node tools/arenas/run/_boss4Models.mjs`.
- Sprawdzone w grze: trzy fazy, śmierć bossa i ukończenie pokoju.
