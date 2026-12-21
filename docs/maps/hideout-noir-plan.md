# Kryjówka „Kamienna” od nowa: plan przebudowy (od 21 XII 2026)

Plik stanu pracy. Po przerwie zacznij od pierwszego niezaznaczonego zadania.
Kopia poprzedniej wersji (runda 10, bez commita): `artifacts/maps/hideout/backup-r10/r10.tgz`.

## Czego chce użytkownik

- Kryjówka „nie siedzi”: ma być mroczna i cyberpunkowa. Wolno ją przebudować bardzo mocno.
- Jeden pokój skupia warsztat, ekwipunek (system powstaje na innej gałęzi), drzewko talentów
  i ulepszenia kryjówki (przyszły system). Nazwa „xyz” była robocza.
- Trofea i pozostałe funkcje przenieść do nowego układu.
- Usunąć dialogi głosowe, zostawić tekst. Teksty barwne i sensowne, bez sztampy.
- Praca razem z Codexem astra, spokojnie, etapami. Cel: arcydzieło.
- Wznawiać automatycznie po wyczerpaniu limitu 5h. Commit i push tylko na prośbę.

## Kierunek

Ta sama stacja, bo toczy się na niej misja M15, ale nie „zadbany dworzec”, tylko nielegalne miasto pod miastem:
niski, ciasny, mokry, z warstwami kabli, blach i szyldów. Ciemność jest tłem, a światło prowadzi.

1. **Wartości:** ok. 70% kadru ciemne, 25% średnie, 5% świecące. Bez równego światła otoczenia, które wypłaszczało
   poprzednią wersję. Każda strefa ma jedno światło główne i jedno kontrujące.
2. **Kolor:** zimny granat i czerń, do tego bursztyn. Fiolet, zieleń i błękit tylko jako znak konkretnego miejsca.
   Koniec z zielonymi kaflami i kolorowymi lampionami w całej hali. Czerwień, cyan i magenta nadal zakazane (ADR 0006).
3. **Skala:** jedna duża przestrzeń z torem i wodą, reszta niska i gęsta. Krótsze dojścia: ze startu do każdej stacji
   najwyżej ok. 15 s.
4. **Gęstość:** rury, kable, klimatyzatory, siatki, para, folie, dobudówki z kontenerów na peronie.
5. **Mniej, ale lepiej:** puste pokoje znikają albo łączą się z sąsiednimi.

### Główny pokój: „Kuźnia”

Dwupoziomowa komora z bramą na tory. Cztery stanowiska wokół środka, każde z własną sylwetką i kolorem:

| Stanowisko          | Bryła                               | Kolor       | Stan                              |
| ------------------- | ----------------------------------- | ----------- | --------------------------------- |
| Warsztat            | stół z ramionami i spawarką         | bursztyn    | działa (`workshop`)               |
| Ekwipunek           | rama z pancerzem i szuflady na broń | ciepła biel | miejsce pod system z innej gałęzi |
| Talenty             | fotel pod pierścieniem projektora   | fiolet      | działa (`talents`)                |
| Ulepszenia kryjówki | stół z makietą stacji               | błękit      | miejsce pod przyszły system       |

Trofea wiszą w przejściu z peronu do Kuźni, więc gracz mija je przed każdym wyjściem.

## Układ (specyfikacja, 22 XII)

Osie: x na wschód, +z na południe, y 0 = poziom peronów, dno torów −1,6. Hala zostaje szeroka na z −13…13, więc pasują
żebra i kasetony sklepienia; skraca się z 80 do 56 m (x −28…28). Nowy generator: `tools/hub/kamienna/`, wynik ten sam
`src/data/hub/hideout.json`; stary `tools/hub/hideout/` usuwamy dopiero po przejściu testów. `_kit.mjs` przenosimy.

| Strefa                       | Zakres                        | Zawartość                                                                                                |
| ---------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Kuźnia**                   | x −48…−32, z −9…9, strop y 8  | Spawn (−45; 0; 0) twarzą na wschód, przez bramę widać tory. Cztery stanowiska opisane pod tabelą         |
| Śluza trofeów                | x −32…−28, z −5…5             | Pomost nad wodą i brama 8 × 5 m; trofea na ścianie północnej, pusta ściana południowa na przyszłe        |
| Peron A                      | x −28…28, z −13…−5            | Tablica misji i Szron przy x −22; ognisko x −12; kontenery w dwóch piętrach x −8…10; schody na antresolę |
| Kanał                        | x −28…28, z −5…5              | Woda od startu (nie dopiero po M15), po M15 wyższa; skład na torze południowym z 2,9, x −14…22           |
| Peron B                      | x −28…28, z 5…13              | Wąski, ciemny, za składem; wejście do serwerowni i radia, pompy Igi                                      |
| Antresola                    | x 6…24, z −13…−8, y 4,2       | Kwatery w kontenerach, szyb wentylacyjny (wyjście z M15); pod spodem magazyn (ranni, Tymon)              |
| Kładka                       | x −1…1,4, z −8…8, y 4,2       | Łączy antresolę z peronem B; stanowisko snajpera w M15                                                   |
| Bar „Ostatni Kurs” z kuchnią | x −14…6, z −25…−13, strop 3,2 | Jedna ciasna sala: lada baru, okienko Heli, szafa grająca, Tomasz, klaser                                |
| Serwerownia i radio          | x −4…14, z 13…23, strop 3,4   | Bajt, Lena, rdzeń; terminal obrony w M15                                                                 |
| Ściana zaginionych           | x −24…−18, z 13…17            | Cicha wnęka na końcu peronu B                                                                            |
| Portal wschodni              | x 28…34                       | Poligon (`arena`), worek treningowy; w M15 stąd wchodzą wrogowie                                         |

Kuźnia, patrząc od spawnu na wschód: **warsztat** po lewej z przodu (−41; −5,5), **ekwipunek** po lewej w głębi
(−35; −6,5), **talenty** po prawej w głębi (−35; 6), **ulepszenia** po prawej z przodu (−41; 5,5). Galeria techniczna
y 4,2 dookoła ścian N i S (tylko widok, bez wejścia). Środek pusty: kratownica 8 × 6 m z bursztynem od spodu.

Światło: jedno mocne na stanowisko, zero ogólnego w Kuźni; w hali ognisko, jedno okno składu, lampy co 12 m i zimna
poświata portalu. `hemiIntensity` startowo ok. 1,1, sklepienie ma ginąć w ciemności, a sylwetki czytać się na mgle.

M15: cele zachowują id. Antresola i magazyn na peronie A, łączność w serwerowni, skrzynie w Kuźni zamiast w wagonie,
szyb na antresoli, wrogowie z portalu wschodniego. Kwestia Wolan o „wagonie-warsztacie” zmienia się na Kuźnię.

## Zadania

Kierunek z obrazów i ton dialogów zaakceptowane przez użytkownika 22 XII. Nic nie czeka na decyzję.

- [x] 0. Kopia zapasowa poprzedniej wersji
- [x] 1. Obrazy koncepcyjne: hala i Kuźnia; wybór kierunku przez użytkownika
- [x] 2. Usunięcie głosów: nagrania, odtwarzacz, powiązania, narzędzia, testy
- [ ] 3. Dialogi od nowa: karta głosu każdej postaci, potem kwestie, rozmowy, reakcje, wersja angielska
- [ ] 4. (w toku: `tools/hub/kamienna/`, brakuje `_life.mjs` i `_campaign.mjs`) Szczegółowy układ i surowe bryły; przejście wszystkich dojść w grze
- [ ] 5. Stacje ekwipunku i ulepszeń w danych oraz panelach, z kontraktem w `docs/api.md`
- [ ] 6. Zestaw modeli od astry według obrazów
- [ ] 7. Tekstury (Codex image, po jednej naraz)
- [ ] 8. Światło, mgła, woda, para, dźwięk tła
- [ ] 9. NPC, trasy, kot, trofea, elementy kampanii
- [ ] 10. Klon do M15 (`buildM15.mjs --level`), osłony, spawny, testy misji
- [ ] 11. QA mapy, 60 FPS, testy, zrzuty, surowa ocena; poprawki do skutku
- [ ] 12. Dokumentacja systemu

## Dziennik

- 21 XII: plan i kopia zapasowa.
- 21 XII: głosy usunięte (81 nagrań, odtwarzacz, narzędzia; w historii gita zostają). Dymek trwa tyle, ile zajmuje
  przeczytanie kwestii. Testy kryjówki, typy zielone.
- 21 XII: zasady i karty postaci w `docs/maps/hideout-dialogi.md`; rozmowy `druzyna_m*` zostają.
- 22 XII: astra (gpt-6.3-astra) robi 5 modeli Kuźni: `tools/blender/sets/kuznia.py` → `kz_*.glb`. Druga partia (hala: buda z kontenera,
  plandeka, korona kabli, rury pierwszego planu, stojak trofeów, kratownica podłogi) po odnowieniu limitu Codexa.
- Obrazy: `artifacts/maps/hideout/concept/hala.png`, `kuznia.png`.

- 22 XII, ok. 00:20: generator `tools/hub/kamienna/` (`_shell`, `_forge`, `_hall`, `_rooms`, `_life`, `_looks`, `_campaign`, `build.mjs --check`) pisze poprawny `hideout.json`; 5 modeli `kz_*` astry wstawione; stacje `equipment` i `upgrades` dodane (typ, teksty PL/EN, układ); mokra posadzka `kz_wet_floor`; spawn patrzy na wschód (`playerSpawnYawDeg`). Zrzuty: `bash artifacts/maps/hideout/shoot.sh kN`. Zostało: światło sal i hali, testy huba, dialogi, `api.md`, poboczne przedmioty i `hideoutAmbience`/`ambience`, neony EN, M15, dokumentacja.
- 22 XII, później: zrzuty `artifacts/maps/hideout/k3{a,b,c}.jpg`. Przeniesione na nowe współrzędne: goście kampanii (`npcs.pl.json`), `sideFurniture`, `hideoutAmbience`, `ambience`, ślady kampanii. Galeria/antresola ma y 5,5 (nie 4,2). Testy: `bash artifacts/maps/hideout/t.sh`; ostatnio 354 z 358 przechodzi, zostało:
  - `hubMap` „małe strefy nie dostają podpisu” (`memorial` dostaje podpis; wybrać inną strefę), kolor warsztatu w `src/world/hubMap.ts` już poprawiony na `amber` (nie sprawdzone);
  - `hubScene`: worek (`hub tp 25.6 -10.4`, cel zasłania Witek) i siedzisko `seat_canteen_bench` (`hub tp -11.7 -17.35`).
- Następne: dialogi PL i EN (reguły w `hideout-dialogi.md`; stare kwestie w `npcs.pl.json` to poradnik do gry, wszystkie bazowe `lines`, `reactions` i rozmowy poza `druzyna_m*` do przepisania; bez rodzaju gramatycznego gracza; Mira ma stół w Kuźni, nie wagon), neony EN po indeksie, kontrakt `equipment`/`upgrades` w `docs/api.md`, druga partia modeli astry (hala), kanał M15, dokumentacja, FPS.
