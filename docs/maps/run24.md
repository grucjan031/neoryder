# run24 — Luksusowy kompleks mieszkalny („Złota klatka”)

Wysokie piętro Kurogane Arms w nocnej blokadzie. Budynek chroni lokatorów tak dokładnie, że sam stał się klatką: kraty zjeżdżają na okna, a mosiężne jaskółki na ścianach to kamery programu OKO DOMOWE. Szklane fasady od północy, zachodu i wschodu pokazują miasto (panorama, `panoramaDropM: 120`). Generator: `tools/arenas/run/run24.mjs`, bryła i wyposażenie `_run24Residence.mjs`, modele `tools/blender/sets/run24_klatka.py` (`run24_*`) i `_run24Models.mjs` (`lux_*`), tekstury `tools/textures/mapA.py` i `lux.py`. Pogoda `luxuryResidence`.

**Punkt centralny:** ptaszarnia w holu (4,2 × 5,9 m) z drzewem i uciekającymi jaskółkami, widoczna od wejścia przez całą recepcję. Za nią mural i rzeźba kinetyczna z ośmiu jaskółek pod stropem.

**Światło:** ciemne wnętrze (hemisfera 2,6) z plamami bursztynu przy żyrandolach, kinkietach i klatce; fiolet w sypialni i u dzieci, zieleń w siłowni i serwerowni, błękit w biurze ochrony. Tapeta, kasetony i parkiet mają `albedo` (pełne barwy tekstury).

## Układ (X na wschód, Z na południe)
| Pomieszczenie | Rzut | Wysokość | Treść |
|---|---|---|---|
| Recepcja | x −8…18, z 8…20 | 4,8 m | dywany z klatką prowadzą do holu, lada, portret założyciela, ekran BLOKADA PIĘTRA / FLOOR LOCKDOWN, przewrócony lokaj-robot z tacą |
| Hol ptaszarni | x −8…8, z −6…8 | 7,2 m | klatka, marmurowe schody (z −2) na antresolę klubową na północy i zachodzie (y 3,7): biblioteka, mural, fotele, globus |
| Penthouse | x −30…−8, z −20…−6 | 3,6 m | salon, fortepian, jadalnia, wyspa, sypialnia za szkłem, wanna przy oknie, kolekcja Iskry |
| Kawalerka | x −8…8, z −20…−6 | 3,6 m | bałagan gracza, „THEY WATCH YOU SLEEP”, wyjście ewakuacyjne |
| Mieszkanie rodzinne | x 8…30, z −20…−6 | 3,6 m | przerwany obiad, kącik dzieci, alarm ewakuacji na telewizorze |
| Siłownia | x −30…−18, z −6…8 | 3,6 m | lustra z zieloną listwą, bieżnie przy oknie, ekran monitoringu |
| Strefa wspólna | x −18…−8, z −6…8 | 3,6 m | loża z dywanem, akwarium, biblioteczka, holo z podglądem mieszkań |
| Korytarz | x 8…18, z −6…8 | 3,6 m | chodnik, kinkiety, portret, porzucone walizki |
| Remont | x 18…30, z −6…8 | 3,6 m | lampy budowlane, folia, pod tynkiem gniazda na kolejne kamery |
| Strefa rekreacyjna | x −30…−18, z 8…20 | 3,6 m | bilard pod mosiężną lampą, bar, sauna, ciało lokatora |
| Techniczne | x −18…−8, z 8…20 | 3,6 m | serwery, agregat, gniazdo dronów i zapasowe jaskółki |
| Biuro OKO DOMOWE | x 18…30, z 8…20 | 3,6 m | ściana ekranów, konsola, dokumenty |

**Moduły zaplecza:** kawalerka, siłownia, pomieszczenie techniczne, biuro i remont mają własne zabudowy ścian (`run24_wall_flat`, `_gym`, `_tech`, `_files`; funkcja `dressRooms`). Dwa moduły `run24_wall_flat` plecami do siebie dzielą kawalerkę na sypialnię i kuchnię.

## Elementy interaktywne
| id | Gdzie | Działanie |
|---|---|---|
| `chandelier` | dźwignia przy wejściu z recepcji do ptaszarni (3,7; 8,3) | zrywa mosiężny żyrandol nad środkiem recepcji; miażdży i zostaje jako osłona |
| `founder-stash` | przycisk w bibliotece antresoli (2,7; −5,7) | regał odsuwa się i odsłania skrytkę założyciela: jednorazowy zapas |
| `house-eye` | wyłącznik w biurze OKO DOMOWE (18,2; 13) | gasi światło w holu, korytarzu i recepcji; wrogowie w środku są na chwilę ogłuszeni |

## Easter eggi
- TV w recepcji i w penthousie: „YOUR HOME IS YOUR PRISON”.
- Dokument „Program OKO DOMOWE: monitoring lokatorów” (remont, techniczne, administracja) i ekrany monitoringu sypialni.
- Kolekcja wycinków o Iskrze i gablota w penthousie.
- „THEY WATCH YOU SLEEP” w kawalerce i w korytarzu.
- Notatka „Przekazałam plany szybów… — R.” w strefie rekreacyjnej (mieszkanka współpracująca z ruchem oporu).
- Niedokończony posiłek (penthouse, mieszkanie rodzinne), terminal z alarmem ewakuacyjnym.

## NPC
`luxResident` (cywilne, eleganckie ubrania, 6 wariantów): ukrywający się (`cowering`) w holu, mieszkaniu rodzinnym i administracji, mieszkańcy przy oknach, próbujący użyć terminalu, uciekający w korytarzu, ciało (`dead`) w strefie rekreacyjnej.
