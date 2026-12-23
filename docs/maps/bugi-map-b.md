# Błędy kolizji i anomalie wizualne: run14–run27 (agent B)

Stan pracy z grudnia 2026. Gałąź `bugi-map-b`, worktree `neoryder-mapy-c`. Mapy powstają z generatorów `tools/arenas/run/`; JSON-ów nie edytować ręcznie.

## Co działa na wszystkich mapach

- `_bodyBlocks.mjs` — `bodyBlocks(arena)`: duże modele stojące bez kolizji (szafy, regały, tablice, monitory ścienne) dostają ukryty blok ciała.
- `_bodyFit.mjs` — `fitBodies(arena)`: modele z listy `LOOSE` zamiast jednej obwiedni mają do 8 brył policzonych z trójkątów GLB, więc nie stawiają niewidzialnej ściany obok siebie. Model skręcony dostaje swój prawdziwy rzut. Kolejny luźny model = dopisać nazwę do `LOOSE` i wygenerować mapę.
- Sprawdzenie: `node tools/maps/playerProbe.mjs <id> --out <kat>`, potem `node tools/maps/collisionAudit.mjs <id> --probe <kat>`.

## Poprawki

| Mapa | Błąd → poprawka |
|---|---|
| run14 | plakaty na złej wysokości, tablica ogłoszeń w powietrzu, torba i krzesło w biurku → przestawione |
| run15 | ekrany DJ-a obok nośnika, liny foyer (z 21,2) zamykające przejście, sofa w kształcie U jako pełny prostopadłościan |
| run16 | tablica i kabel na innych modelach; portal torów (x ±32,2) z niewidzialną ścianą 2 m |
| run17 | portrety na x ±7 wchodziły w sąsiednie elementy; bramka skanera nie do przejścia |
| run18 | ramy, tablice, banery i murale schowane w ścianie; blok nad APC (−7,9, 4,8) zatrzymywał kule |
| run19 | skały z niewidzialnym słupem 1,5×4 m, bananowce i palmy zatrzymujące gracza obok liści |
| run20 | rampy gruzu w złą stronę, butelki w powietrzu, naklejki przecięte narożnikami |
| run21 | okno wycięło modele pryczy i kapsuły, a zostawiło ich kolizję (niewidzialne ściany) → meble obok okna; umywalki, półki, ramy i znak wyjścia wyjęte ze ścian |
| run22 | ekrany terminali (−11,8, 13,2 i 19,6), naklejka biohazard (33,6, 20,7) i napis za szafą (−22,4, −24) były niewidoczne; lampa, manifesty i dron wisiały nad blatami |
| run23 | schody (−24,4, 12–19) stopą w ścianie i z pełną bryłą 2,6×3,8×7,4 → odwrócone, kolizja stopniami, klapa w stropie; lampy LED przez słupy; szyld ISKRA w narożniku; graffiti za półkami, pryczą i skrzyniami; przedmioty nad blatami |
| run24 | portret i kolaż za niszami wazonów, dokument w świetle drzwi, gaśnica w stole warsztatowym, ekran obok terminala (9, −8,8), posiłki w powietrzu |
| run25 | mural za gzymsem, tablice na modułach ściany, brak kolizji kolektorów, korzeni serca i tablicy korkowej |
| run26 | radar w stropie (−10,2, −19,4) i za ścianą monitorów (−26, −5,8), napis za okładziną (−22, 3,9), ekran za szafą (9,8, 9,4), gablota w ścianie (29,6, 21), kubki i lampa nad blatem |
| run27 | brak tekstury dokumentu (−12, −9,8), graffiti za zabitymi oknami, sigile za gobelinami, neon na gobelinie, łaty desek na plakatach, płaty tapety za regałami, naczynia do 0,28 m nad blatem, lampa nad pulpitem 0,47 m, wiszące oprawy bez kabla |

## Świadome wyjątki

- Drobiazgi do ok. 0,6 m, przedmioty na blatach, liście, zasłony, folie, siatki i płaskie elementy ścienne cieńsze niż 0,25 m nie mają kolizji.
- Puste półki regałów (`wh_pallet_rack`) i krzesła biurowe mają pełną obwiednię: audyt podaje tam 0,5–0,65 m, ale gracz nie ma po co tam wchodzić.
- Hologramy i drony wiszą celowo; zacieki sufitowe są naklejkami typu `floor` pod stropem (run27).
- run16: tor (y −6,1) jest poza zasięgiem wrogów, tak było przed poprawkami. run19: teren za kopułą nieosiągalny.
