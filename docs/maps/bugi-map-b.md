# Błędy kolizji i anomalie wizualne: run14–run27 (agent B)

Stan pracy z grudnia 2026. Gałąź `bugi-map-b`, worktree `neoryder-mapy-c`. Mapy powstają z generatorów `tools/arenas/run/`; JSON-ów nie edytować ręcznie.

## Co działa na wszystkich mapach

- `_bodyBlocks.mjs` — `bodyBlocks(arena)`: duże modele stojące bez kolizji (szafy, regały, tablice, monitory ścienne) dostają ukryty blok ciała.
- `_bodyFit.mjs` — `fitBodies(arena)`: modele z listy `LOOSE` zamiast jednej obwiedni mają do 8 brył policzonych z trójkątów GLB, więc nie stawiają niewidzialnej ściany obok siebie. Model skręcony dostaje swój prawdziwy rzut. Kolejny luźny model = dopisać nazwę do `LOOSE` i wygenerować mapę.
- Sprawdzenie: `node tools/maps/playerProbe.mjs <id> --out <kat>`, potem `node tools/maps/collisionAudit.mjs <id> --probe <kat>`.

- `SHELLS` w `_bodyFit.mjs`: duże modele z własną siatką pocisków (kopuła, wieża, rdzeń, serce, klatka, brama serwisowa) — ich ukryte bryły zatrzymują tylko ciała.
- `snapToWalls(k)` z `_snapWalls.mjs` na wszystkich mapach: meble przyścienne bez szpary (`SNAP_LOG=1` wypisuje ruchy; wyjątek: zabudowa kuchni run24 przy zasłonie).

## Poprawki

| Mapa | Błąd → poprawka |
|---|---|
| run14 | plakaty na złej wysokości, tablica ogłoszeń w powietrzu, torba i krzesło w biurku → przestawione |
| run15 | ekrany DJ-a obok nośnika, liny foyer (z 21,2) zamykające przejście |
| run16 | tablica i kabel na innych modelach |
| run17 | portrety na x ±7 wchodziły w sąsiednie elementy; rdzeń (0, −9,5) zatrzymywał kule 1,5 m od siebie |
| run18 | ramy, tablice, banery i murale schowane w ścianie; blok nad APC (−7,9, 4,8) zatrzymywał kule |
| run19 | skały z niewidzialnym słupem 1,5×4 m, bananowce i palmy zatrzymujące gracza obok liści |
| run20 | rampy gruzu w złą stronę, ołtarzyki i sofa 0,24 m od ściany, butelki w powietrzu, naklejki przecięte narożnikami |
| run21 | okno wycięło modele pryczy i kapsuły, a zostawiło ich kolizję (niewidzialne ściany) → meble obok okna; umywalki, półki, ramy i znak wyjścia wyjęte ze ścian |
| run22 | ekrany terminali (−11,8, 13,2 i 19,6), naklejka biohazard (33,6, 20,7) i napis za szafą (−22,4, −24) były niewidoczne; lampa, manifesty i dron wisiały nad blatami |
| run23 | schody (−24,4, 12–19) stopą w ścianie i z pełną bryłą 2,6×3,8×7,4 → odwrócone, kolizja stopniami dostępna też dla wrogów, klapa w stropie; lampy LED przez słupy; szyld ISKRA w narożniku; graffiti za półkami, pryczą i skrzyniami; przedmioty nad blatami |
| run24 | portret i kolaż za niszami wazonów, dokument w świetle drzwi, gaśnica w stole warsztatowym, ekran obok terminala (9, −8,8), posiłki w powietrzu |
| run25 | rośliny z bryłą do 5×4,6 m (niewidzialna ściana i kule w powietrzu) → pień 0,5 m; serce i kolektory zatrzymywały kule obok siebie; mural za gzymsem, tablice na modułach ściany, brak kolizji kolektorów, korzeni serca i tablicy korkowej |
| run26 | radar w stropie (−10,2, −19,4) i za ścianą monitorów (−26, −5,8), napis za okładziną (−22, 3,9), ekran za szafą (9,8, 9,4), gablota w ścianie (29,6, 21), kubki i lampa nad blatem |
| run27 | brak tekstury dokumentu (−12, −9,8), graffiti za zabitymi oknami, sigile za gobelinami, neon na gobelinie, łaty desek na plakatach, płaty tapety za regałami, naczynia do 0,28 m nad blatem, lampa nad pulpitem 0,47 m, wiszące oprawy bez kabla |

Pułapki (gracz spadający z góry nie mógł wyjść): run23 kąt (27,6, 12,6) za siedzącym lokatorem, run25 kieszeń (2,1, −19,1) za dwiema kapsułami → lokator odsunięty, kieszeń zamknięta bryłą ciała.

Postacie i punkty: mieszkaniec run21, trzej pracownicy run22, badacz run25 i dwaj operatorzy run26 stali w bryłach mebli → przestawieni; spawny run22 (20, 0) i run26 (22, −3) odsunięte od mebli; kryjówki run27 wyjęte ze ścian.

## Stan końcowy audytu

`map:qa` 0 błędów na 14 mapach. Bez uwag powyżej 0,66 m dla ciała i 0,3 m dla kul: run21, run22, run26, run27. Zostaje:

- run14 `pr_tower` i run18 `wh_walker`, `brk_apc`, `brk_arming_gantry`, run24 `run24_cage`, `run24_stair`: uproszczony kształt pocisków (`src/world/decorShapes.json`) różni się od siatki o 0,1–0,4 m, a na `brk_apc` audyt podał raz 1,44 m (2 trafienia).
- Miejsca niedostępne dla nawigacji wrogów: run20 (9, −10) i (17, −7) na piętrze 7,2 m, run24 (29, −4,5) — po kilka komórek 0,5 m.

## Świadome wyjątki

- Drobiazgi do ok. 0,6 m, przedmioty na blatach, liście, zasłony, folie, siatki i płaskie elementy ścienne cieńsze niż 0,25 m nie mają kolizji.
- Puste półki regałów (`wh_pallet_rack`) i krzesła biurowe mają pełną obwiednię: audyt podaje tam 0,5–0,65 m, ale gracz nie ma po co tam wchodzić.
- run15: sofy U (x 18,3) mają pełną bryłę do wysokości oparcia; ciaśniejsza robiła na siedzisku azyl. run16: portale torów (x ±32,2) zamykają mapę. run18: blok nad APC trzyma gracza z dala od dachu, pod niskim końcem schodów `brk_flight` nie da się wejść. run19: bambus ma pień 0,8 m tylko dla ciał.
- run20: krawędzie dziur w stropie i zabite okna, run24: kraty i zasłony — audyt liczy styk ciała z cienkim modelem.
- Hologramy i drony wiszą celowo; zacieki sufitowe są naklejkami typu `floor` pod stropem (run27).
- run16: tor (y −6,1) jest poza zasięgiem wrogów, tak było przed poprawkami. run19: teren za kopułą nieosiągalny.
