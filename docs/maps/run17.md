# run17 — krypta danych Kurogane Arms

Tajne archiwum bez okien na dwóch poziomach. Podgląd: `?scene=map-walk&map=run17&debug=1`,
walka: `?scene=room-test&room=run17`.

## Układ (północ = −Z, wyjście)

- **Śluza** (południe, y = 0): bramka skanująca i skrytki.
- **Archiwum główne** (40 × 18 m): regały nośników, czytelnia w nawie. Na wschód gabinet
  głównej archiwistki, na zachód sala skanów.
- **Krypta** (40 × 26 m, strop 13 m nad dnem): galeria dookoła na y = 0, dno na y = −6,
  wiszący rdzeń danych nad mozaiką, sześć sarkofagów danych. Cztery biegi schodów.
- **Pod archiwum** (y = −6): zimna serwerownia i Depozyt 0 za okrągłymi drzwiami skarbca,
  połączone przejściem.
- **Przedsionek** (północ): skrytki i wyjście.

## Easter eggi

Skrytka 19 ze śpiącym Pikusiem, dyskietka i kaseta „RUN 0” w gablotach, ekran „Usunąć
świadków?”, stan pamięci z hasłem, akta płk. Vane'a, portret z zamazaną twarzą i regulamin
bez punktu 4.

## Źródła

Generator: `tools/arenas/run/run17.mjs`, `_run17Vault.mjs`; modele `vlt_*`:
`_run17Models.mjs`; tekstury: `tools/textures/vlt.py`, `vlt-prompts.json` (siedem obrazów
z Codexa, napisy proceduralne). Pogoda i motyw: `dataVault`. Test: `run17Navigation.test.ts`.

Ocena własna na podstawie zrzutów: 8/10. Mapa jest w pulach `roomPools` obu sektorów
(użytkownik zgodził się na automatyczną akceptację map powyżej 7,5/10). Płynność na
prawdziwej karcie graficznej i przebieg walki nie były sprawdzane.

## Przebudowa, grudzień 2026

`_run17Life.mjs`: boazerie, neony, reliefy, skrytka (x 22,4…27,4; z 17,4…20) i mechanizmy `core-surge` (wyładowanie pod rdzeniem),
`cold-room` (mróz w serwerowni), `vault-lasers` i `zero-exhibit` (lasery i zapasy w Depozycie 0), `archivist-globe` (przesuwny regał),
`archivist-stash`, `archive-lights`. Podłoga skrytki jest celowo nieosiągalna do czasu obrócenia globusa. Ocena własna: 8,8/10.

Druga dogrywka (23 grudnia 2026): Kamień, stal i boazeria pokazują teraz pełną teksturę (`albedo` w
`arenaMaterials.json`); wcześniej był to płaski szary odcień. Hole i boki krypty dostały sarkofagi, katalogi i
postumenty.
