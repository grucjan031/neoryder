# run24 — Luksusowy kompleks mieszkalny

Wysokie piętro prywatnego kompleksu dla zamożnych mieszkańców tuż po nagłym incydencie: część lokatorów uciekła w pośpiechu, inni zostali. Szklane fasady od północy, zachodu i wschodu pokazują żywe miasto z systemu panoramy (`weather.lighting.panoramaEnabled`, `panoramaDropM: 120`) — wieżowce, światła okien, reklamy i ruch pojazdów. Generator: `tools/arenas/run/run24.mjs`, bryła i wyposażenie `_run24Residence.mjs`, modele `_run24Models.mjs` (`lux_*`), tekstury Codexa `tools/textures/lux.py` + `lux-prompts.json`. Pogoda `luxuryResidence` (bez opadów we wnętrzu).

## Układ (X na wschód, Z na południe)
| Pomieszczenie | Rzut | Wysokość | Treść |
|---|---|---|---|
| Recepcja | x −8…18, z 8…20 | 4,8 m | wejście, lada recepcji, ściana wodna, winda, kanapa, porzucona walizka, TV „YOUR HOME IS YOUR PRISON” |
| Hol | x −8…8, z −6…8 | 7,2 m | antresola z balustradą, żyrandol liniowy, kanapy, ekran holo, rzeźba, bonsai |
| Apartament penthouse | x −30…−8, z −20…−6 | 3,6 m | salon z widokiem, fortepian holo, wyspa z niedokończonym posiłkiem, jadalnia, sypialnia za szklaną ścianką, wanna wolnostojąca, kolekcja Iskry |
| Kawalerka | x −8…8, z −20…−6 | 3,6 m | łóżko, biurko gracza, aneks, siedzisko przy oknie (mieszkaniec przy oknie), „THEY WATCH YOU SLEEP”, wyjście ewakuacyjne |
| Mieszkanie rodzinne | x 8…30, z −20…−6 | 3,6 m | stół z przerwanym obiadem, piętrowe łóżko dzieci, zabawki, akwarium, terminal z alarmem ewakuacyjnym |
| Siłownia | x −30…−18, z −6…8 | 3,6 m | bieżnie przy oknie, ławki, hantle, wioślarz, ekran monitoringu |
| Strefa wspólna | x −18…−8, z −6…8 | 3,6 m | kanapa, fotele, ekspres, regał, akwarium |
| Korytarz apartamentów | x 8…18, z −6…8 | 3,6 m | inteligentne zamki, ławka, obrazy, porzucone torby |
| Apartament w remoncie | x 18…30, z −6…8 | 3,6 m | rusztowanie, drabina, farby, folia, płyty g-k, gruz, ukryty dokument o monitoringu |
| Strefa rekreacyjna | x −30…−18, z 8…20 | 3,6 m | bilard, bar whisky, sauna, leżak, ciało mieszkańca, notatka ruchu oporu |
| Pomieszczenie techniczne | x −18…−8, z 8…20 | 3,6 m | szafy serwerowe, agregat, szafa sterownicza, rury, dokument o monitoringu |
| Administracja budynku | x 18…30, z 8…20 | 3,6 m | konsola ochrony, ściana monitoringu lokatorów, biurko z dokumentem |

## Easter eggi
- TV w recepcji i w penthousie: „YOUR HOME IS YOUR PRISON”.
- Dokument „Program OKO DOMOWE: monitoring lokatorów” (remont, techniczne, administracja) i ekrany monitoringu sypialni.
- Kolekcja wycinków o Iskrze i gablota w penthousie.
- „THEY WATCH YOU SLEEP” w kawalerce i w korytarzu.
- Notatka „Przekazałam plany szybów… — R.” w strefie rekreacyjnej (mieszkanka współpracująca z ruchem oporu).
- Niedokończony posiłek (penthouse, mieszkanie rodzinne), terminal z alarmem ewakuacyjnym.

## NPC
`luxResident` (cywilne, eleganckie ubrania, 6 wariantów): ukrywający się (`cowering`) w holu, mieszkaniu rodzinnym i administracji, mieszkańcy przy oknach, próbujący użyć terminalu, uciekający w korytarzu, ciało (`dead`) w strefie rekreacyjnej.
