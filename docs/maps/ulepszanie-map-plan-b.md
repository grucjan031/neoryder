# Przegląd i ulepszanie map: część B — plan i stan

Uzupełnia `ulepszanie-map-plan.md` (agent A). Mapy: boss1, boss3, boss4, run1, run3, run11, run12, run13, run14, run15, run16. Worktree `neoryder-mapy-b`, gałąź `mapy-b`, push na `origin/main`. Procedura i rubryka: `docs/maps/qa.md`.

Oceny „przed” są surowe, wystawione po obejrzeniu zrzutów oczami gracza (22 XII 2026).

| Mapa  | Znalezione                                                                                                             | Naprawione                                                                                                                                                       | Ocena przed | Ocena po | Status                                        | Hash     |
| ----- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------- | --------------------------------------------- | -------- |
| boss1 | brak generatora (JSON ręczny); pusta tarcza bez osłon, granica i portal bez detalu                                     | –                                                                                                                                                                | 7,5         |          | etap 2                                        |          |
| boss3 | płaskie światło (hemisfera 5,4), gołe ściany z jednym powtarzanym panelem, pusty strop i posadzka, tanie białe odłamki | nowe światło strefami, Komora Zero, wrota i uprząż (astra), nisze zbiorników, strop, moduły ścian, loże inwestorów, kanały, cele, zabudowa schodów, ślady i płyn | 6           | 8,7      | gotowe; dojdzie element interaktywny z bazy C | 0a8172ba |
| boss4 | –                                                                                                                      | –                                                                                                                                                                | 8,5         |          | fazy do sprawdzenia                           |          |
| run1  | klockowe biurka sterowni, długie gołe ściany, obrócone K-09 i STOP, za ciemne antresole                                | nowa paleta i światło, mech na lawecie, paletyzator, karuzela, bramy, taśmociągi, instalacje, sterownia, zrzut kontenera i rozłącznik                            | 6,5         | 8,7      | gotowe                                        |          |
| run3  | gołe ściany przy rampach i na antresoli, podwójna biała tablica za plakatem, pusta część nad rampą                     | –                                                                                                                                                                | 8           |          | do poprawek                                   |          |
| run11 | pojedyncze puste tablice, ciemna posadzka korytarza                                                                    | –                                                                                                                                                                | 8,5         |          | lekko                                         |          |
| run12 | gołe granatowe ściany, puste studio, ten sam ekran 8×, stół prezentera z klocków, czarny bok głośnika przy wyjściu     | wieża ekranów, krąg planu, łukowy stół, pierścień lamp, trybuna, plan talk-show, kurtyny, nowa paleta; rozdzielnica świateł i barek                              | 6,5         | 8,8      | gotowe                                        |          |
| run13 | słup zasłania tablicę „Strażnik głębin”                                                                                | –                                                                                                                                                                | 8,7         |          | lekko                                         |          |
| run14 | puste pokoje i gołe ściany na końcach galerii (22,7; 9,6; 21), pusta posadzka holu                                     | –                                                                                                                                                                | 8           |          | do poprawek                                   |          |
| run15 | prawie czarne szatnia, VIP i toalety, płaskie butelki, gołe ściany                                                     | –                                                                                                                                                                | 7           |          | do poprawek                                   |          |
| run16 | ciemne, puste pomieszczenia dyżurki; reszta stacji mocna                                                               | –                                                                                                                                                                | 8,3         |          | do poprawek                                   |          |

`map:qa` na starcie: 0 błędów na wszystkich jedenastu mapach (ostrzeżenia: boss1 26, boss3 4, boss4 47, run1 6, run3 4, run11 1, run12 1, run13 0, run14 1, run15 2, run16 4).

## Kolejność etapu 2

boss3 → run1 → run12 → run15 → boss1 → run3 → run14 → run16 → boss4, run11, run13.

## Dziennik

- 2026-12-22: worktree, ocena map, zlecenie astrze trzech modeli boss3 (`gol_zero`, `gol_door_torn`, `gol_cradle`).
- 2026-12-22: boss3 przebudowany; `map:qa` 0 błędów, testy boss3/audyt/pogoda zielone, wzorce ataków bossa sprawdzone na zrzutach.
- 2026-12-22: run1 i run12 przebudowane (modele: astra `wh_walker`, reszta własna); pierwsze mechanizmy z bazy C sprawdzone w grze. Limit 5h Codexa wyczerpany do 23:31.
