# run22 — Terminal transportowy Kurogane Arms

Fragment terminalu logistycznego Kurogane Arms: wysoka hala przeładunkowa z suwnicami, plac kontenerów i zaplecze terminalu na jednym poziomie. Generator: `tools/arenas/run/run22.mjs`, bryła i wyposażenie `_run22Terminal.mjs`, modele `_run22Models.mjs` (`trm_*`), tekstury Codexa `tools/textures/trm.py` + `trm-prompts.json`. Motyw i pogoda `terminal`.

## Układ (X na wschód, Z na południe)
| Pomieszczenie | Rzut | Wysokość | Treść |
|---|---|---|---|
| Hala przeładunkowa | x −12…24, z −24…10 | 12 m | dwie suwnice na torach i słupach, kontener na haku, kratownice dachu, lampy high-bay, trzy doki (środkowy = wyjście), kontenery i palety jako osłony, roboty AGV |
| Strefa kontenerów | x 24…36, z −24…10 | 12 m | sterty kontenerów 40' po 1–3, alejka środkiem, suwnica, światła ostrzegawcze; otwarta do hali na 16 m |
| Kontrola przesyłek | x −12…6, z 10…24 | 4,2 m | stoły sortowni, skaner taśmowy, regały paczek, terminale z listą przesyłek, okno na halę |
| Magazyn sprzętu | x 6…24, z 10…24 | 7,5 m | regały paletowe, stojaki prototypów broni, skrzynie TOP SECRET, wózek widłowy |
| Załadunek tajnych przesyłek | x 24…36, z 10…24 | 7,5 m | bramka-skaner i strażnik, skrzynie BIOLOGICAL, kapsuła, walizka projektu ISKRA |
| Punkt kontroli bezpieczeństwa | x −24…−12, z 10…24 | 4,2 m | wejście na mapę, bramki obrotowe ze skanerem, stanowisko ochrony, monitoring |
| Operatorzy terminalu | x −24…−12, z −4…10 | 4,2 m | pulpity przodem do okna na halę, ściana monitoringu, alarm o nieautoryzowanym ładunku |
| Pomieszczenie techniczne | x −24…−12, z −24…−4 | 4,2 m | szafy sterownicze, kolektor rur, serwery, agregat |
| Warsztat pojazdów autonomicznych | x −36…−24, z −24…−4 | 6 m | podnośniki z robotami AGV, ściany narzędzi, stacje dronów |
| Biuro kierownika transportu | x −36…−24, z −4…10 | 4,2 m | biurko, gablota Kurogane, tablica z listami przewozowymi |
| Szatnia i pokój socjalny | x −36…−24, z 10…24 | 4,2 m | szafki, automaty, stolik |

Połączenia tworzą pętle: punkt kontroli → kontrola przesyłek → hala, punkt kontroli → operatorzy → hala, techniczne → hala, magazyn → załadunek tajny → plac kontenerów → hala, warsztat ↔ biuro ↔ szatnia.

## Easter eggi
- Kontener z napisem „WE DELIVER WHAT THEY HIDE” (hala i plac).
- List przewozowy w biurze kierownika i w załadunku tajnym: „POZYCJA 13: BRAK W SYSTEMIE”.
- Terminal operatorów i kontroli: „NIEAUTORYZOWANY ŁADUNEK”.
- Skrzynie „DO NOT OPEN – BIOLOGICAL”, walizka i etykieta projektu ISKRA.
- Nisko za szafami w pomieszczeniu technicznym: „HEADQUARTERS OF EVIL CORP”.

## NPC
`terminalWorker` (personel logistyczny w kamizelkach, pasy z narzędziami, różne fryzury i ubrania) i `terminalGuard` (ochrona w ciemnych kurtkach z krótkofalówką). Przy alarmie uciekają do `hideSpots`.

## Światło
Ciepła biel lamp hali w plamach, pomarańczowe (bursztynowe) pulsujące światła ostrzegawcze przy dokach i w alejce kontenerów (czerwień zarezerwowana dla wrogów, ADR 0006), zielone akcenty skanerów, błękit monitorów, fiolet przy przesyłce ISKRA.

## Podgląd
`?scene=room-test&room=run22&debug=1`; zrzuty: `node tools/screens/run22Shots.mjs [katalog] [filtr]`.

## Przebudowa, grudzień 2026

- Okładziny i neon pod stropem w ośmiu pomieszczeniach zamiast powtarzanego betonu w pasy.
- Trzy wielkie murale frachtu w hali i na placu, fioletowe i bursztynowe linie pod dachem.
- Mechanizmy: zrzut kontenera z suwnicy (`crane-drop`), wyłącznik świateł hali, zawór pary w technicznym, wyładowanie skrzyni ISKRA, zapas w skrzyni „TOP SECRET”.
- Drzwi startu i wyjścia bez szpar (`openingPad: 0`).
- Znane: probe wskazuje 9 punktów bez nawigacji wrogów, w wąskich miejscach za meblami i kontenerami. Zostawione.

Druga dogrywka (23 grudnia 2026): Pełne tekstury betonu, blach i posadzek; okładziny `cmd_wall_navy`, `cmd_wall_lit`,
`run7_bunker` zamiast gładkich farb.
