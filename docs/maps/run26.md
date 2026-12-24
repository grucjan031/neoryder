# run26 — Tajne centrum dowodzenia Kurogane Arms

Podziemne centrum koordynacji operacji korporacji: z niego Kurogane Arms zarządza placówkami, obserwuje miasto i śledzi ruch oporu ISKRA. Ciemne, eleganckie wnętrza w grafitach i czerni, niebieskie i bursztynowe listwy LED (czerwień zarezerwowana dla wrogów, więc „czerwone oświetlenie” z założeń to bursztyn), duże ekrany i hologramy. Generator: `tools/arenas/run/run26.mjs`, bryła i wyposażenie `_run26Command.mjs` (bez nowych modeli, wyłącznie istniejące `off_*`, `lab_*`, `res_*`, `brk_*`, `trm_*`). Tekstury Codexa `cmd_*` (powierzchnie, ekrany, plakaty): `tools/textures/cmd-prompts.json`. Pogoda `commandCenter` (bez opadów, jasne światło otoczenia). NPC: `cmdOperator`, `cmdOfficer`, `cmdClerk`, `cmdCommander` oraz `terminalGuard`.

Dwa poziomy: parter (podłoga y = 0, wysokość 4 m) i poziom podziemny (podłoga y = −4,8, strop pod płytą parteru na y = −0,6; sala dowodzenia sięga do stropu parteru, ok. 8,8 m). Granice x −30…30, z −22…22; wejście od południa (x = 0), wyjście w północnej ścianie sali planowania (x = −20).

## Układ (X na wschód, Z na południe)

| Pomieszczenie                 | Poziom | Rzut                | Treść                                                                                                     |
| ----------------------------- | ------ | ------------------- | --------------------------------------------------------------------------------------------------------- |
| Główny hol wejściowy          | parter | x −10…10, z 12…22   | recepcja, ławki, witryna Kurogane, logo na ścianie                                                        |
| Punkt kontroli bezpieczeństwa | parter | x −10…10, z 4…12    | bramki obrotowe, stanowisko ochrony, szafki, szyld „CHECKPOINT”                                           |
| Galeria nad salą dowodzenia   | parter | x −10…10, z 0…4     | szklana balustrada, ławki, widok na salę, schody w dół przy wschodniej ścianie                            |
| Sala odpraw                   | parter | x −30…−10, z 10…22  | trzy rzędy krzeseł, ściany ekranowe, mównica, tablice, holo                                               |
| Pomieszczenie monitoringu     | parter | x −30…−10, z −6…10  | ściany kamer, stanowiska operatorów, ciemna, niebieska poświata                                           |
| Sala planowania operacji      | parter | x −30…−10, z −22…−6 | stół holo, stół konferencyjny, tablica ISKRA, wyjście na północy                                          |
| Biuro dowódcy                 | parter | x 10…30, z 10…22    | biurko pułkownika, bar, trofea, kanapa; przeszklona ściana do holu; ciepłe światło                        |
| Pokój operatorów              | parter | x 10…30, z −6…10    | osiem stanowisk biurkowych, konsola, ekran analityczny                                                    |
| Zbrojownia ochrony            | parter | x 10…30, z −22…−6   | stojaki z bronią, szafy, szafki, stół, siłownia ochrony                                                   |
| Główna sala dowodzenia        | −4,8   | x −10…10, z −22…0   | amfiteatr w czterech podestach, centralny stół holo z hologramem, globusy, ekrany na ścianach, listwy LED |
| Centrum monitorowania miasta  | −4,8   | x −30…−10, z −22…−8 | ściana kamer, stanowiska, stół holo z mapą, globus                                                        |
| Serwerownia operacyjna        | −4,8   | x −30…−10, z −8…4   | dwa rzędy szaf serwerowych, szafy sterownicze, chłodne światło                                            |
| Pomieszczenie komunikacji     | −4,8   | x 10…30, z −22…−8   | konsole łączności, terminal z listą placówek, tajne przejście                                             |
| Tajne archiwum dokumentacji   | −4,8   | x 10…30, z −8…4     | regały z aktami, szafy, stół, bardzo ciemne                                                               |

Schody (15 stopni po 0,3 m, bieg 9,4 m) prowadzą z galerii wzdłuż wschodniej ściany sali dowodzenia do podłogi poziomu podziemnego; szklana balustrada przy schodach. Drzwi poziomu podziemnego: sala dowodzenia ↔ monitoring miasta, serwerownia i łączność; monitoring miasta ↔ serwerownia. Archiwum ma jedyne wejście ukryte w ścianie komunikacji, obok odsuniętego regału `blm_secret_shelf`.

## Ekrany, hologramy, światło

- Hologramy (`holo_kurogane`, `oc_telemetry`) nad stołami w sali dowodzenia, planowania i monitoringu miasta, korzystające z istniejącego animowanego shadera holo (linie skanujące, zakłócenia).
- Ekrany: `cmd_city_map`, `cmd_facilities`, `cmd_ops_graphs`, `cmd_map_list` plus istniejące `screen_*`, `lux_monitoring`; ekrany wbudowane w modele konsol i ścian kamer.
- Listwy LED (niebieskie i bursztynowe) na suficie sali dowodzenia i krawędziach podestów; światła buczące i migające w serwerowni, komunikacji i archiwum.
- Główna sala jasna i pełna ekranów, tajne pomieszczenia (serwerownia, archiwum) ciemne.

## Easter eggi

- Tablica operacyjna ISKRA (`cmd_iskra_board`) w sali planowania.
- Lista poszukiwanych z „Obiektem 0” (`cmd_wanted_hero`) w monitoringu.
- Dokument „OPERATION BROKEN CHAINS” (`cmd_broken_chains`) na biurku dowódcy i na ścianie archiwum.
- Ukryty napis „THEY KNOW WE ARE WATCHING” (`cmd_they_know`) na ścianie za szafami w serwerowni, w przerwie rzędu.
- Terminal z rejestrem placówek (`cmd_map_list`) w komunikacji.
- Mały napis „HEADQUARTERS OF EVIL CORP” (`cmd_evil_hq`) nisko na ścianie zbrojowni.
- Notatka Iskry z kodem do archiwum (`cmd_iskra_message`) na stole w archiwum.

## NPC

Operatorzy (sala dowodzenia, monitoring, komunikacja, pokój operatorów), oficerowie (stół holo, planowanie, odprawy, galeria), urzędnicy (recepcja, odprawy, biuro, archiwum), dowódca placówki w biurze, ochrona (`terminalGuard`) w holu, przy kontroli i w zbrojowni. Razem 34 postacie; wszyscy cywilni, bez wrogów.

## Testy i zrzuty

`tests/unit/run26Navigation.test.ts`: osiągalność spawnów, wyjścia, kryjówek i pomieszczeń obu poziomów, schodów i podestów, liczba NPC, pusty audyt geometrii. Zrzuty: `node tools/screens/run26Shots.mjs [katalog]`.

## Przebudowa, grudzień 2026

- Każde pomieszczenie ma własną okładzinę i neon; wcześniej wszystkie ściany były szare i miały białe plamy światła.
- Plamy: `cmd_wall_black` ma roughness 0,88 (wspólny z run22 i run24), a punkty światła zeszły 1,15 m pod strop. Skutek uboczny: 72 zgłoszenia `lampWithoutFixture` poziomu info, bo oprawa jest dalej niż 0,6 m.
- Światła pokoi bocznych działają tylko na swojej kondygnacji (`visibleFrom` y0/y1).
- Główny ekran sali dowodzenia: panorama miasta `run26_wall_city`.
- Mechanizmy: zgaszenie sali dowodzenia, przeciążenie holostołu, gaszenie halonem w serwerowni (strefa mrozu), lasery w wejściu do archiwum z wyłącznikiem, teczka ISKRA z zapasem.
- Fotele amfiteatru stoją 0,3 m bliżej pulpitów (`z0 + 2.2`): za nimi musi zostać 1 m, inaczej rząd jest zamknięty dla wrogów,
  a gracz wskakuje tam i strzela bezkarnie. Pilnuje tego `tests/unit/mapSafeSpots.test.ts`.

Druga dogrywka (23 grudnia 2026): Pełne tekstury ścian, posadzek i sufitów zamiast gładkich barw. Wyspy wyposażenia na
środku dużych sal (`islands()`): recepcja, makiety miasta, ring, cewka, serwery, katalogi.

Półstopnie (24 grudnia 2026): przejście środkiem amfiteatru ma stopnie 0,225 m przed każdym podestem 0,45 m. Wcześniej piesi wrogowie i wieżyczki nie wchodzili na podesty i stali pod nimi.
