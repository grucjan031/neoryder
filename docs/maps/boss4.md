# boss4 — Zainfekowana symulacja (Infernex)

Arena bossa na wzór `boss1`, ale symulację zajął ognisty wirus. Dane: `src/data/rooms/boss4.json`, generowane przez
`node tools/arenas/run/boss4.mjs`. Zrzuty do oceny: `node tools/screens/boss4Shots.mjs <katalog> [filtr]`.
Scena testowa: `?scene=room-test&room=boss4&debug=1`, komenda `boss pattern <fan|charge|leap|wave|sweep|swarm>`.

## Układ
- Heksowa pustka (`SimulationVoid`, `simulation.variant: "infected"`) o promieniu 22 m, heks 1,25 m.
- Paleta ognia (`tuning.render.simulation.infected`): pomarańcz, bursztyn, fiolet i biały żar. Czerwień zostaje dla
  Infernexa i jego znaczników.
- Otchłań wypełnia lawa (`inf_lava`) zamiast siatki; niebo to płonąca burza (`inf_void_sky`), monolity to spalone
  panele (`inf_monolith_panel`), heksy podłogi są zwęglone i mają żarzące się pęknięcia (`inf_floor_tile`).
- 25 wysuniętych heksów (`simulation.columns`): 12 wysokich (3,2 m) daje osłonę przed strumieniem ognia i zatrzymuje
  toczącego się bossa, a 13 niskich (0,9 m) da się przeskoczyć, żeby uciec z ognia na podłodze. Kolizja każdego heksa
  to trzy ukryte bloki obrócone co 60°.
- Motyw `infected` (`src/data/themes/infected.json`), cztery długie światła, wejście jako portal od południa.

## Tekstury
Lokalny ComfyUI (SDXL): `python tools/textures/comfyInf.py` generuje surowe obrazy, `--build` robi WebP do
`public/assets/textures/sim/`. Czerwienie są przesuwane do bursztynu (`calm_red`).
