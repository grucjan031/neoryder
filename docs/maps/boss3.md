# boss3 — Laboratorium projektu GOLIAT

Trzecia mapa z puli bossów runu (`roomPools.boss` w Kurogane i Bulwarze). Tajna hala eksperymentów
medycznych Kurogane Arms. Boss: **GOLIAT** (`goliat`), opis w `docs/systems/enemies.md`.
Test: `?scene=room-test&room=boss3&debug=1`, w konsoli `god`, `boss respawn`,
`boss pattern swipe|charge|leap|wave|fan|summon`, `boss phase <1–3>`.
Zrzuty do oceny: `node tools/screens/boss3Shots.mjs [katalog] [filtr]`.

## Układ (`tools/arenas/run/boss3.mjs` → `src/data/rooms/boss3.json`)

Hala 60 × 52 m, strop 12 m, wejście od południa (+Z).

- **Północ:** Komora Zero (`gol_zero`), rozerwana od środka i świecąca na zielono: punkt centralny
  widoczny od wejścia. Można do niej wejść po rampie. Przed nią leżą wyrwane wrota
  (`gol_door_torn`, niska osłona), grube odłamki i rozlany płyn; ślady stóp prowadzą na krąg prób.
  Obok serwerownia (błękit) i trzy cele z pryczami i łańcuchami (bursztyn). Nad nimi loże
  inwestorów z sylwetkami za szybą.
- **Boki:** osiem zbiorników z uśpionymi klonami (ta sama bryła co boss, rzadsza siatka)
  w podświetlonych niszach z instalacją. Kanały odżywki w posadzce biegną od nich do komory.
- **Środek:** krąg pola prób pod robotem chirurgicznym, sześć żelbetowych filarów 2,4 m. Filar
  zatrzymuje szarżę i ogłusza bossa.
- **Południe:** pomost na 4,6 m z dwoma biegami schodów i sterownią; pod nim sala zabiegowa
  (ciepłe światło) i analityka (błękit) z trzema małymi zbiornikami młodych klonów (te same `gol_tank_*`, skala 0,41). GOLIAT mieści się pod pomostem. Przy zachodnich schodach
  stoi uprząż transportowa olbrzyma (`gol_cradle`).
- Dziewięcioro naukowców (`scientist`) reaguje jak inni cywile i ucieka do `hideSpots`.

Pokój nie ma fal: kończy go śmierć bossa. Żołnierze to obstawa z początku walki i wezwania.

**Światło:** ciemna hala (hemisfera 2,0, klucz 0,55) i osobne barwy stref. Silnik świeci ośmioma
lampami, więc komora i krąg mają `priority`, a lampy pod pomostem `visibleFrom`.

## Modele i tekstury

Oprawa hali (nisze, moduły ścian i stropu, loże, kanały, cele, odłamki):
`node tools/arenas/run/_boss3Detail.mjs [model…]`. Komora, wrota i uprząż (Blender, model Codex astra):
`"D:/Blender/blender.exe" -b --factory-startup --python-exit-code 1 --python tools/blender/sets/gol_zero.py`,
potem `python tools/levels/mergeModelBounds.py gol_`.

Modele `gol_*`: `node tools/arenas/run/_boss3Models.mjs [model…]`. Klony powstają z
`tools/models/goliatLow.glb` (`python tools/models/goliat.py 0.13 tools/models/goliatLow.glb`).
Tekstury `gol_*`: `python tools/textures/gol.py` (posadzka, skóra, ściana i beton z Codexa, reszta
obrazów z ComfyUI skryptem `comfyGol.py`, szyldy, godło, ślady stóp, płyn i pazury proceduralnie).

## Mechanizmy (22 XII 2026)

| Id              | Wyzwalacz                                                  | Skutek                                                                                 |
| --------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `capsule-drop`  | dźwignia na ścianie sterowni (pomost) i na filarze (12; 9) | kapsuła `gol_capsule` z suwnicy spada na (0; 9,4), miażdży i zostaje jako pełna osłona |
| `surgeon-shock` | rozdzielnice na filarach (−12; −8), (−12; 9) i (12; −8)    | robot chirurgiczny razi prądem krąg prób 11 × 11 m przez 3,5 s, odnowienie 20 s        |

Ocena przed przebudową: 6, po: **8,9**. Sprawdzone w grze: trzy fazy, śmierć bossa i ukończenie pokoju.
