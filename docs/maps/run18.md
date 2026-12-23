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

## Garnizon 7, noc przed wymarszem (druga przebudowa, 23 grudnia 2026)

Powód: puste posadzki, gołe ściany z pustaków i jedna oliwka w całej mapie. Układ ścian, role i liczba fal bez zmian.

- **Punkt centralny:** w hali stoi kolos (`wh_walker`) w suwnicy uzbrajania (`brk_arming_gantry`), na wprost wejścia. Wokół niego
  transporter w naprawie, podajnik pocisków, amunicja i instrumenty orkiestry. Te przedmioty są osłonami.
- **Sale:** każda ma w tabeli `ROOMS` własną okładzinę do stropu (`wall`), posadzkę (`floor`) i podsufitkę (`ceil`).
  Wartownia: budka i zapora z worków. Sypialnia A: starzy żołnierze, stół do kart. Sypialnia B: rekruci, forty z prycz.
  Stołówka: kuchnia polowa, mural uczty, lampiony. Strzelnica: ulica z fasad ze sklejki. Odprawa: makieta dzielnicy.
  Gabinet: muzeum łupów, fortepian, bar.
- **Korytarze i sufity:** tablice ekwipunku, rury z zaworami, murale, kanały i koryta kablowe (`brk_ceiling_rig`).
- **Światło:** lampy wiszą 0,95 m pod stropem, a źródło jest pod kloszem (`lamp()`), więc strop nie ma białych plam.
- **Poprawione przy okazji:** otwór sypialni A leżał na osi ściany działowej z siłownią i był zasłonięty; przesunięty na z = 1,5.
  Dach transportera był miejscem poza zasięgiem wrogów; nad pojazdem wisi teraz silnik, a bryła sięga stropu.

Modele: `tools/blender/sets/run18_koszary.py`. Tekstury: `tools/textures/mapyC.py --run18` i `run18-prompts.json`.
