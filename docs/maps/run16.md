# Run16 — stacja metra Rondo Zenit

Czynna stacja linii 2 w stylu warszawskiego metra: jasny granit, surowy beton, wielkie panele
z kolorowego szkła z nazwą stacji, biało-żółty skład. Dwa perony boczne, dwa tory, ruch w obie strony.

**Stan odbioru:** ocena własna autora mapy 8/10 na podstawie zrzutów z gry. Mapa jest w pulach
`roomPools` obu sektorów (użytkownik zgodził się na automatyczną akceptację map powyżej 7,5/10).

## Plan

Północ = −Z (wyjście), południe = +Z (wejście). Hale na y = 0, perony na y = −5, tory na y = −6,1.

```text
Z=-27        +--------EXIT--------+
             | zapiekanki  stoliki|            hala północna, y 0
Z=-14  +-----+=====otwór 14 m=====+-----+
       |   schody   antresola  schody   |      peron 2, y −5 (Port Północny)
Z=-4,8 |--------------||----------------|
 tunel =      tor 2   ||kładka          = tunel
 tunel =      tor 1   ||y 0             = tunel
Z=4,8  |--------------||----------------|
       |   schody   antresola  schody   |      peron 1, y −5 (Kuroyama)
Z=14   +---+======otwór 14 m======+-----+
           | kwiaty    bramki     schemat|     hala południowa, y 0
Z=28       | biletomaty  ENTRY   obsługa |
```

## Strefy i walka

| Strefa | Rola |
| --- | --- |
| Hala południowa | Start; linia bramek jako osłony do pasa, szerokie przejście z boku. |
| Antresole i kładka | Najkrótsza droga do wyjścia, odsłonięta z obu peronów. |
| Perony | Gabloty jako pełne osłony; cztery biegi schodów. Skład na postoju zasłania strzały między peronami. |
| Dyspozytura, rozdzielnia | Pomieszczenia za peronami z dwojgiem drzwi: obejście i miejsce posiłków. |
| Hala północna | Wyjście, pawilon z zapiekankami. |

Pociąg: peron 1 pierwszy raz w 14. sekundzie, peron 2 w 44. Zasady w `docs/systems/metro.md`.
Cywile w garniturach: `metroCommuter` i `metroTalker` na obu peronach i w halach.

## Oprawa

Modele `mtr_*` z `tools/arenas/run/_run16Models.mjs` i `_run16Train.mjs`; tekstury z
`tools/textures/mtrProcedural.py` (napisy, szkło) i Codexa (posadzka, okładziny, plakaty).
Motyw i pogoda `metroStation`. Znak stacji jest własny, bez logo prawdziwego przewoźnika.

## Easter eggi

| Gdzie | Odkrycie |
| --- | --- |
| Ściana pod antresolą, peron 1 | „Zaginął kot Pikuś”, ostatnio widziany przy szafce nr 19. |
| Ściana pod antresolą, peron 2 | Ksero: „potem zapytać pana Henryka (nie ma go)”. |
| Bok pawilonu z zapiekankami | Menu: „Kurogane XXL” i polecenie Bajta. |
| Schemat linii | Linia 1 nieczynna od stacji Kamienna. |
