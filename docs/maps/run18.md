# run18 — koszary Kurogane Arms

Fragment garnizonu: piętnaście pomieszczeń i dwa korytarze wokół hali apelowej (72 × 60 m).
Podgląd: `?scene=map-walk&map=run18&debug=1`, walka: `?scene=room-test&room=run18`.

## Układ (północ = −Z, wyjście)

- **Południe:** sala sypialna B, łaźnia, wartownia (wejście), ambulatorium, pralnia.
- **Środek:** sala sypialna A i siłownia na zachodzie, hala apelowa (strop 8,4 m, transporter
  opancerzony, pomost na 3,6 m z dwoma biegami schodów), stołówka i kuchnia na wschodzie.
- **Północ:** strzelnica, zbrojownia, przedsionek wyjścia, sala odpraw, gabinet dowódcy.
- Korytarze południowy (bursztyn) i północny (błękit) łączą skrzydła. Sąsiednie pokoje mają
  też przejścia boczne, więc większość tras tworzy pętle.

## Źródła

Generator: `tools/arenas/run/run18.mjs`, `_run18Barracks.mjs`. Pokoje i przejścia są w tabelach
`ROOMS` i `DOORS`; ściany, lamperie, ościeża i progi powstają z nich automatycznie, a `against()`
stawia mebel plecami do ściany według obwiedni modelu. Modele `brk_*`: `_run18Models.mjs`.
Tekstury: `tools/textures/brk.py`, `brk-prompts.json` (osiem obrazów z Codexa, napisy
proceduralne). Pogoda i motyw: `barracks`. Test: `run18Navigation.test.ts`.

Ocena własna na podstawie zrzutów: 8/10. Mapa jest w pulach `roomPools` obu sektorów
(użytkownik zgodził się na automatyczną akceptację map powyżej 7,5/10). Płynność na
prawdziwej karcie graficznej i przebieg walki nie były sprawdzane.

## Przebudowa, grudzień 2026

`_run18Life.mjs`: neony stref, murale, godła, narożniki i mechanizmy `engine-hoist` (zrzut silnika), `garrison-power`,
`shower-steam`, `kitchen-gas` (cel do rozstrzelania) i `armory-stash`. Modele `brk_engine`, `brk_neon_crest`, `brk_gas_rack`:
`tools/blender/sets/mapy_c.py`. Ocena własna po zmianach: 8,5/10.
