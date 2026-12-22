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
- [x] 3. Dialogi od nowa: karta głosu każdej postaci, potem kwestie, rozmowy, reakcje, wersja angielska
- [x] 4. Szczegółowy układ i surowe bryły; przejście wszystkich dojść w grze
- [x] 5. (kontrakt w `api.md` jeszcze do dopisania) Stacje ekwipunku i ulepszeń w danych oraz panelach, z kontraktem w `docs/api.md`
- [ ] 6. Zestaw modeli od astry według obrazów
- [ ] 7. Tekstury (Codex image, po jednej naraz)
- [x] 8. Światło, mgła, woda, para, dźwięk tła
- [x] 9. NPC, trasy, kot, trofea, elementy kampanii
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
- 22 XII, 01:40 (podagent Opus, etap „szczegółowe modele”): użytkownik chce szczegółowych modeli wszędzie. Nowe zestawy Blendera
  oparte na `kz_hall.py`: `kz_build.py` (barierki, dwuteowniki, okładziny ścian, okna, świetliki, świetlówki, szyld, krata, terminal
  poligonu, stół klasera, wysięgnik worka), `kz_props.py` (pralki, rowery, bilard, regały, łóżka, drzwi, grządki, lampiony, girlandy…),
  `kz_wall.py` (kanały, wyciągi, rozdzielnie, hydranty, tarcze, stół strzelecki, pamiątki zaginionych). Po eksporcie zawsze
  `python tools/levels/mergeModelBounds.py kz_`. Worek treningowy w `hubPropView.ts` jest toczony, nie z pudełek.
- Nowe mechanizmy: `visibleFrom` w światłach (lampa nie zabiera puli innym salom), `stop` w punktach tras (postój z czynnością),
  zerkanie na gracza podczas postoju, powrót Heli do lady przy podawaniu zupy, `hub tp x z yaw pitch y`.
- Naprawione przy okazji: goście kampanii stojący w blokach (Tymon, ocalała, Ida); nowy test sprawdza schemat na każdym etapie kampanii.
- Testy: `bash artifacts/maps/hideout/t.sh`; QA: `npm run map:qa -- hideout`; zrzuty `artifacts/maps/hideout/shoot.sh k14`.
- Zostało: po odnowieniu limitu Codexa (ok. 3:20) 7 obrazów z `tools/textures/kuznia-prompts.json` i duże modele astry
  (pompa, biurko Bajta, gablota trofeów, brama zachodnia, suwnica, generator, ściana narzędzi, stojak broni, kasa, automat);
  dialogi PL/EN od nowa; klon M15 (`buildM15.mjs --level`); dokumentacja; e2e.
- 22 XII, 02:10 (podagent Opus): **dialogi od nowa** PL i EN dla wszystkich 30 NPC (kwestie, reakcje, kampania, 53 nowe rozmowy);
  karty postaci i wątki w `hideout-dialogi.md`. Rozmowa czeka, aż uczestnicy się zejdą (`chatterSpreadM`), a chodzący przystają.
- **Własne postacie zamiast manekinów**: `tools/blender/residents.py` + obsada w `residents_cast.py` → `npc_residents.glb`
  (33 głowy z fryzurą, nakryciem i mimiką oraz detale stroju z wagami kości). Gra: `src/scenes/hubResidents.ts` (mruganie, usta przy
  mówieniu, podnoszenie wzroku, `look.girth`). Portrety do oceny: `bash artifacts/maps/hideout/port.sh pN [filtr] [odległość] [all]`.
  Po zmianie `_looks.mjs` (tułów, odcień) uruchomić Blendera ponownie, bo detale rzutują się na wybrany strój.
- Zostało: 7 obrazów i duże modele astry (limit Codexa odnawia się ok. 3:20), klon M15, dokumentacja, e2e, FPS.

### Stan na 22 XII, ok. 02:35 (dla wznowienia)

- **M15 zrobione**: układ sklonowany (`node tools/levels/buildM15.mjs --level`, zawsze z `--level`, ponawiać po każdej zmianie
  kryjówki); `missionM15Level.test.ts` 16/16, w tym porównanie położeń i wysokości brył z kryjówką. Misja obejrzana na zrzutach.
- Kanał ma dwa zejścia do wody (wschód i zachód); gracz i wrogowie wychodzą nimi na perony.
- Nowe `tools/hub/kamienna/_grime.mjs`: zacieki, kałuże, graffiti, ślady. Czy naklejka mieści się na licu ściany:
  `python artifacts/maps/hideout/decalfit.py` (pusty wynik = dobrze).
- Wydajność: uproszczone głowy na dystans (`npcDetailM`, `npcDetailMarginM`) i scalanie z budżetem trójkątów. Pomiar 1080p:
  najwolniejszy kadr (spawn) 62 FPS średnio. Skrypt: skopiować `artifacts/maps/hideout/fps.mjs` do `tools/screens/` i uruchomić node'em.
- Naprawione: pył po przejeździe pociągu wyglądał jak czarne kwadraty (kontur), łata na stole bilardowym, tęczowe plamy oleju.
- Stary generator `tools/hub/hideout/` usunięty (nic go nie używało). Wzmianki o nim w `docs/systems/hub.md` i `docs/maps/hideout.md`
  są nieaktualne i czekają na poprawę razem z dokumentacją.
- Testy: `t.sh` 364/364, M15 i mieszkańcy 21/21, `tsc` czysty poza cudzymi `tests/unit/_tmp*`.
- **W toku**: e2e (`hub`, `klaserHub`, `hubSetpieces`, `hubCutaway`, `missionM15`) po zmianie współrzędnych; wynik w
  `artifacts/maps/hideout/e2e.txt`. Punkty `hub tp` w `hub.spec.ts` i `klaserHub.spec.ts` są dobrane, ale jeszcze niepotwierdzone.
- **Następny krok**: poprawić e2e według wyniku, potem dokumentacja (hub.md, render.md, assets.md, hideout.md, api.md).
  Po odnowieniu limitu Codexa (ok. 3:20): 7 obrazów i duże modele astry. Na końcu znów `buildM15.mjs --level`, testy i FPS.
- 22 XII, 02:45: dokumentacja przepisana na nowy układ (`hideout.md`, `hub.md`, `api.md`, `render.md`, `assets.md`, opis M15). E2E huba
  wykryło dwa braki, już naprawione: Kuźnia była przy starcie cicha (doszły deszcz za bramą i wyciąg w `_ambience.mjs`), a rozmowa o
  ostatniej misji przegrywała z codziennymi (`hubChatter.ts`, pierwszeństwo `until`). Doszły testy: postój z czynnością, zerkanie,
  powrót do lady, `visibleFrom`, zbieranie się rozmówców, wyjście z kanału. Po zakończeniu przebiegu e2e powtórzyć dwa pierwsze
  padnięte testy z `hub.spec.ts`.
- 22 XII, 02:46: nowy zestaw `tools/blender/sets/kz_deck.py` (ściana monitorów, najazd kablowy, posterunek i hamak na dachu składu,
  zbiornik na wodę, worki strzelnicy, regał z książkami), wstawiony w `_hall.mjs` (`trainRoof`, `range`, `deckLife`) i `_rooms.mjs`.
  Trasa Węgielka sięga targu. Test huba 370/370. Pełny przebieg e2e: 23 zielone (w tym misja M15), 6 padło; wszystkie sześć
  poprawione (dźwięk Kuźni, rozmowa o misji, współrzędne lady i kota), powtórka 7/7 zielona (`artifacts/maps/hideout/e2e2.txt`).
- 22 XII, 02:52: pełny pomiar FPS po nowych modelach w `artifacts/maps/hideout/fps.txt` (od najwolniejszego). Następne: `map:qa hideout`
  po naklejkach i `kz_deck`, kontrast poligonu i kładki (najsłabsze kadry), portrety gości kampanii, a po ok. 3:20 obrazy Codexa
  (`gen.py` w scratchpadzie sesji) i modele astry.
- 22 XII, 02:58: spawn spadł z 62 do 54 FPS. Porównanie naprzemienne (`artifacts/maps/hideout/ab.mjs`, kopiować do `tools/screens/`,
  argument = lista wariantów; wynik `ab.txt`): modele `kz_deck` ok. 1 FPS, naklejki `_grime.mjs` ok. 9 FPS (96 osobnych siatek).
  Do zrobienia: scalić naklejki `lit` po materiale. `map:qa` ma 1 błąd: okno `kz_vent_window_blue` w regale (8; 12,87).
- 22 XII, 03:05: naklejki naprawione: pole `DecalDef.grounded` (scalanie między płaszczyznami, `renderOrder −1`) i `forceSinglePass`
  w `src/render/city/decals.ts`. Spawn 53–54 → 61 FPS, naklejki kosztują ok. 2 FPS (`ab3.txt`). Okno nad regałem przesunięte na x 9,8.
  Test huba 370/370, M15 odświeżona. Zostaje: kontrola wyglądu na k23, `map:qa`, pełny pomiar.
- 22 XII, 03:08: naklejki na filarach wisiały 2 cm przed trzonem i przebijała je opaska oraz pion kablowy; przeniesione na gładkie boki
  (`SHAFT` w `_grime.mjs`), 11/11 obejrzane z bliska (`artifacts/maps/hideout/piers/`). FPS 1080p: średnia ≥ 60 we wszystkich 41 kadrach
  (spawn 60), ale najgorsze 5% klatek w pięciu kadrach ok. 30 FPS (spawn, śluza, peron 1 i 2 na zachód, tył baru).
  Następne: obrazy Codexa, modele astry, goście kampanii, testy końcowe.
- 22 XII, 03:21: poligon: `met_sandbag_wall` → drugi `kz_sandbags`, biała lampa → ciepła nad stołem z amunicją. Goście kampanii Ida i Tymon
  siedzieli w powietrzu; dostali skrzynki i stołek (`_life.mjs`), Ida przy ogniu przesunięta na (−8,56; −18,95). Test `hubLayout`
  sprawdza teraz siedziska także gości.
  Uwaga: między 03:14 a 03:18 kryjówka się nie uruchamiała (skrzynka odcięła Helę, walidator odrzucał układ). `t.sh` pokazywał wtedy
  stary wynik; poprawiony. Po każdej zmianie układu uruchamiać też `node artifacts/maps/hideout/load.mjs` (5 etapów kampanii).
  Teraz: 370/370, M15 16/16, gra startuje na wszystkich pięciu etapach. W toku: obrazy Codexa.
- 22 XII, 03:41: Codex: 7 obrazów (`kz_patch_plate`, `kz_wagon_panel`, `kz_floor_mesh`, murale i tablice `kz_mural_lamplighter`,
  `kz_turnip_board`, `kz_hook_map`, rysunek `kz_chalk_controller`) podpięte i obejrzane w grze. Astra: `tools/blender/sets/kz_heroes.py`,
  10 modeli zamiast starych brył (brama, suwnica, pompa, narzędzia, gablota, broń, kasa, kolektor, agregat, tablica śledcza). Ja:
  `kz_hacker_desk` (Bajt) i `kz_trophies.py`: 11 pamiątek w gablotach, odblokowanych tym samym warunkiem co panel (test w `hubCampaign`).
  Napisy i plakaty zasłonięte słupkami okładziny poprawione (`artifacts/maps/hideout/bayfit.py`, wartości ujemne = przed słupkiem).
  Codex: 21% okna 5h, reset ok. 8:20.
- 22 XII, 03:53: kadry k25 obejrzane, `map:qa` 0 błędów i 9 uzasadnionych ostrzeżeń, dokumentacja modeli uzupełniona. Nowe modele
  zbiły FPS spawnu do 59, więc stroje postaci na dystans są scalone (`src/scenes/hubNpcFar.ts`), a drobne rekwizyty ukrywane
  (`propCullM`): 41 kadrów średnio ≥ 66 FPS, najgorsze 5% klatek ≥ 57. Testy huba 373/373. W toku: e2e i szeroki zestaw jednostkowy.
- 22 XII, 04:35: pełne testy wykryły skutki uboczne nowego układu, poprawione: zlecenie `z06-przed-switem` (geometria M15) nie wczytywało
  się, bo miało cele i punkty startu ze starej stacji (nowe: antresola, odnoga, galeria południowa; dopisane do e2e zleceń); meble na
  antresoli i galerii oraz zderzaki toru dostały kolizje; medale M15 230/310/415; kwestia Marka o trzech modułach; test epilogu
  aktu III stoi przy właściwej beczce. Wyniki: jednostkowe 6826 zielonych, `arenaPerf` 18/18 osobno, e2e 30/30 (hub, przerywniki,
  zlecenia, M15), akt III 1/1, Klaser i hubSetpieces zielone. Zakres zamknięty; decyzja o commicie należy do użytkownika.
- 22 XII, 08:10: **runda 2** na polecenie użytkownika („rozwijaj dalej z astrą, pracuj, efekty zobaczę za 10 h”; do ok. 18:00).
  Plan: (1) astra: `kz_station.py`, 10 modeli zamiast starych (wagony, stragany, fort dzieci, buda, prycza, biurka, stołki);
  (2) pory stacji: wieczór/noc/świt, inne zajęcia mieszkańców, światło, kwestie, sen na pryczy; (3) antresola i kładka do ≥ 9;
  (4) zdarzenia na stacji poza spadkiem napięcia; (5) kolejne partie modeli astry i tekstury Codexa. Po każdym kroku: `t.sh`,
  `load.mjs`, M15 `--level`, wpis tutaj.
- 22 XII, 08:40: (1) `kz_station` astry (10 modeli) i moje `kz_loft` (parasole, siedzisko, siatka z kłódkami, łóżko dzieci, szklarnia,
  parawany) wstawione; balkon na środku kładki (`BALCONY` w `_shell.mjs`), sypialnia z parawanami, szklarnia Heli, łóżko Oli i Stasia pod
  schodami S. (2) pory stacji działają: `src/world/hubShift.ts`, `_shifts.mjs`, `shifts.pl.json`, sen na wolnej pryczy
  (`bunk_free`), koce śpiących (`hubBlanket.ts`), świt z własnym niebem i smugami. Naprawione: smugi spod krat zaczynały się w połowie
  wysokości hali. Testy huba 388/388, M15 odświeżona. Brakuje: EN pór, e2e pór, opisy w hub.md i api.md.
  W toku: astra `kz_rooms.py` (kontenery, lada i regał baru, rdzeń serwerowni, agregat, portal tunelu, automat, stołek, generator);
  brief `scratchpad/astra_rooms.txt`. Dalej: rekwizyty z opowieścią (`look`), zdarzenia stacji.
- 22 XII, 09:05: EN pór gotowe; e2e `tests/e2e/hubShift.spec.ts` 2/2 (15 śladów do obejrzenia, drzemka przez trzy pory).
  Ślady mieszkańców: rekwizyt `kind: 'look'`, teksty `looks.pl.json` (+EN), miejsca `LOOKS` w `_life.mjs`, kod `src/world/hubLooks.ts`.
  Nocna drezyna (tylko noc, tor północny): `src/world/hubNightTrain.ts`, widok `src/scenes/hubNightTrainView.ts`, model `kz_draisine`,
  dźwięki `hub_draisine_*`, komentarze `nightTrain` w `events.pl.json`, komenda `hub nighttrain`.
  Astra `kz_rooms` (12 modeli) wstawione; okna mieszkań odsunięte od skrzynek na kontenerach, poświaty okien składu zgodne z modelem.
  Wydajność: `rooms` w układzie + `src/world/hubRooms.ts`: wnętrza rysują się tylko, gdy widać ich drzwi. 41 kadrów 1080p: średnia ≥ 65.
  Kadr z wymuszonym zdarzeniem: `SHOT_CMD="hub nighttrain" SHOT_WAIT=20000`. W toku: astra `kz_life.py` (13 modeli: kuchnia Heli, radio,
  serwery, rozdzielnie, ściana zaginionych, bar). Potem: dokumentacja hub.md/api.md, kolejne zdarzenia (świt), twarze i stroje.
- 22 XII, 09:45: `kz_life` (13) i `kz_yard` (20) astry wstawione zamiast ostatnich starych modeli w hali, barze, Kuźni i pompach; pociski
  zatrzymują się na nich jak na starych (`decorBounds.json`). Przejazd pociągu nad stacją drży lampami i ma komentarze (`trainPass`).
  Mieszkańcy: każda z 30 osób ma własną sylwetkę (`src/scenes/hubPhysique.ts`, `BODY` w `_looks.mjs`), kolory i jeden wyrazisty element
  stroju (`tools/blender/residents_garb.py`, siatki `<id>__garb`); śpiący są bez niego, bo przebijał koc. Test `hubPhysique.test.ts`.
  Testy huba 402/402, zlecenia 20/20, start na 5 etapach kampanii OK, M15 odświeżona, 41 kadrów: najgorsza średnia 61 FPS.
  Dalej: interakcje (bilard, gitara), reszta starych modeli (kampania, stołówka, kable), dokumentacja, pełne testy i e2e.
- 22 XII, 10:55: zabawki stacji (bilard, łódki, gitara; `hubToys.ts`, przejście `artifacts/maps/hideout/toys.mjs`) i **drobne sprawy**:
  12 wątków mieszkańców z trwałymi śladami, zapisem w meta, listą na planie stacji i nowymi kwestiami (opis w hub.md). Nowe: warsztat
  Feliksa, ławka Ireny (Irena na niej siedzi), poczta Olka, legowisko Węgielka, czwarty utwór szafy (walc `calmWaltz`), plan stacji bez
  nachodzących podpisów. e2e `hubFavors.spec.ts` złapał błąd zapisu (poprawiony: `MetaManager.setHubFavor`). `kz_campaign` astry (8)
  wstawione i obejrzane na etapach M4, M17, M19. Skrzynka z łódkami odcinała P1 w M15, przesunięta na z −6,7.
  Testy huba 415/415, zlecenia i poziomy misji zielone, M15 odświeżona. Codex: 89% okna 5h, reset ok. 13:25.
  Dalej: świt i drobne zdarzenia, stroje gości kampanii, tekstury i modele astry po resecie, na końcu pełny zestaw testów.
- 22 XII, 11:05: końce peronu 2 (`_corners.mjs`, modele `kz_school`): na zachodzie poczta kurierów (plan tras, rekordy, rower, neon POCZTA),
  na wschodzie szkoła (tablica, dwie ławki, globus, elementarz, lampa). O świcie Tomasz prowadzi tam lekcję z Olą i Stasiem
  (`dawn_lesson`), ślady `look_courier` i `look_lesson` (PL+EN). Naprawione trzy przenikające się modele z `map:qa hideout` (0 błędów).
  Testy huba 415/415, misje i zlecenia 223, tłumaczenia i mapQa zielone, M15 odświeżona. FPS mierzony osobno.
- 22 XII, 11:20: mozaika nad tunelami (`kz_mosaic_lamplighter`, zestaw `hideout5`) zamyka oś hali; plakaty obsługują alfę (`alphaTest`).
  Świt ma zdarzenie: łódź „Spóźniona” i żurawik Igi (`hubFerry.ts`, `hubFerryView.ts`, `kz_ferry.py`, komenda `hub ferry`, przejście
  `artifacts/maps/hideout/ferry.mjs` z `SHOT_SHIFT=dawn`). Napis znacznika stacji nie dubluje już szyldu widzianego z przodu.
  Jaśniejsza kuchenka i prycze. Testy huba 418/418, M15 odświeżona (189 zielonych), tłumaczenia, tekstury i mapQa zielone.
- 22 XII, 11:35: noże w filar przy poligonie (`hubKnives.ts`, `hubKnivesView.ts`, `kz_range.py`, przejście `artifacts/maps/hideout/knives.mjs`):
  drżąca dłoń, pięć rzutów, rekord na kredowej tablicy i w meta (`hubRecords`). Testy huba 424/424, M15 odświeżona, start na 5 etapach OK.
  Dalej: przegląd zakątków, e2e zabawek, po 13:25 modele i tekstury astry.
- 22 XII, 11:55: **wielka latarnia** w Kuźni rośnie z kampanią i po M20 świeci nad kanałem (`kz_lantern.py`, `_campaign.mjs`,
  `look_lantern`, 8 kwestii PL+EN). Testy huba 424, misje 473, e2e `hubShift` 2/2, start na 5 etapach OK, M15 odświeżona.
  Dalej: przegląd 41 kadrów po M20 i po M15 (woda), FPS, po 13:25 astra.
- 22 XII, 12:15: **wieczorny koncert** w barze (`hubConcert.ts`, `concertSong.ts`, `hubMusician.ts`, `kz_acoustic`, `concert.json`):
  Jarek gra naprawdę (IK rąk, struny z syntezy), Ewa słucha z sofy, obok miejsce dla gracza. Testy huba 428/428, dźwięk i dane 183,
  misje 485, start na 5 etapach OK. Brzmienia nikt nie odsłuchał (WAV: `artifacts/maps/hideout/concert.wav`, sprzed korekty proporcji).
- 22 XII, 12:25: galerie Kuźni i **miejsce Kuriera** przy bramie (`kz_galleries.py`, `GIFTS`, `look_nook`, `seat_nook`). Przejrzane 41 kadrów
  po M15 i o świcie: bez usterek. Testy huba 428, misje i dane 586, map:qa 0 błędów, e2e śladów OK, M15 odświeżona.
- 22 XII, 12:50: **gospodarze filarów** (`kz_piers.py`, `PIER_HOSTS`): sześć zabudów, trzy nowe ślady z kampanią, siedzisko w czytelni.
  Testy huba 428, map:qa 0 błędów, M15 odświeżona. Dalej: od 13:25 modele astry, potem pełne sprawdzenia.
- 22 XII, 13:10: linie na posadzce, optymalizacja rysowania (Kuźnia w kawałkach, poświaty, warstwy naklejek; najgorsza średnia 73 FPS),
  czytelnia przeniesiona na (12; 6,9), ogródek na (−4; 6,9), przewód w pompach zamiast lewitującego najazdu. **Kronika** działa z komendy
  `hub chronicle`; miejsce na nią to wagon „zero” (`_tram.mjs`, jeszcze niepodpięty w `build.mjs`), modele robi astra od 13:23
  (`kz_tram.py`). Dalej: wstawić wagon, przerwa w barierce kładki, rekwizyt `chronicle`, testy, M15.
- 22 XII, 13:45: **wagon „zero”** gotowy (modele astry `kz_tram.py`), **antresola** (`kz_mezz.py`: ściana prycz, latawce) i **teatrzyk na
  korbę** (`hubPuppets.ts`, `hubPuppetsView.ts`, 7 sztuk PL+EN). Testy huba 440/440, map:qa 0 błędów, M15 odświeżona, misje i dane 586.
  W toku: **lecznica** Zofii (`_clinic.mjs`, sala x −15..−3,2, z 14..21). Układ i teksty są, 14 modeli `kz_clinic.py` robi astra
  (do tego czasu obwiednie `kz_clinic_*` w `mapModelBounds.json` są tymczasowe). Dalej: `mergeModelBounds.py kz_`, zrzuty, testy, M15.
- 22 XII, 14:06: **lecznica** gotowa (modele astry, ocena ok. 9), M15 po niej jeszcze nieodświeżona. **Wagon Tea i „Ostatni kurs”** w toku:
  kod (`hubRide.ts`, `hubRideView.ts`, `ride.pl.json`, `tests/unit/hubRide.test.ts`), układ `_home.mjs`, ślady i makieta są napisane;
  brakuje czterech ostatnich modeli `kz_home.py` (astra). Dalej: `mergeModelBounds.py kz_`, `build.mjs`, `t.sh`, zrzuty, `buildM15.mjs --level`.
- 22 XII, 14:40: **wagon Tea z „Ostatnim kursem”** i **serwerownia z automatem „Nit w rurze”** gotowe (modele astry `kz_home.py`, `kz_net.py`;
  `hubRide.ts`, `hubArcade.ts`). Testy huba 450/450. Astra robi `kz_entry.py`: bramki biletowe w śluzie i wyposażenie poligonu
  (`kz_range_*`). Dalej: M15 `--level`, e2e `hubShift`, układ śluzy i poligonu, licznik wyjść nad bramkami.
- 22 XII, 15:00: **śluza** (bramki biletowe z obracanym trójnogiem i licznikiem „wyszło/wróciło/przejść dziś”, `hubTurnstiles.ts`,
  `hubTurnstilesView.ts`; pulpit wartownika z księgą, wieszak) i **poligon** (mata, siłownia, tablica wyników, szyna z celami) gotowe z modeli
  astry `kz_entry.py`. Nowe ślady: `look_ledger`, `look_capes`, `look_scores`. Testy huba 454, misje i dane 586, map:qa 0 błędów, M15
  odświeżona, start na 5 etapach OK. Codex 94% okna 5h (reset ok. 18:20), do tego czasu bez astry i bez obrazów.
- 22 XII, 15:45: **tor pamięci** w sali zaginionych (`kz_memo.py`, `look_spikes`), **optymalizacja** (dalecy mieszkańcy jedną siatką, wnętrza
  odcinane obrysem drzwi, zamrożone macierze; najgorsza średnia 69 FPS przy obciążonym komputerze) i **niebo Kamiennej** (`hubStars.ts`,
  `hubStarsView.ts`, `stars.json`, `kz_stars.py`, leżak `seat_stars`, `look_stars`). Testy huba 457, map:qa 0 błędów, M15 odświeżona, testy misji
  186, eslint czysty. Dalej: e2e bramek i `hubShift`, zrzuty lecznicy i wagonu Tea w porach, końcowe sprawdzenia.
- 22 XII, 16:05: **poczekalnia lecznicy** (`kz_waiting.py`: ławka z wagonów, wózek z Kuźni, szkielet „Pan Czesław”, tablica zapłat; ślady
  `look_skeleton`, `look_thanks`, siedzisko `seat_waiting`) i **cztery własne posadzki** (`hideoutTiles.py`). e2e `hubShift` 13/13 (w dwóch
  przebiegach). Układ zapisywać przez `artifacts/maps/hideout/b.sh` (najpierw `--check`).
- 22 XII, 16:12: posadzka Kuźni (`kz_forge_floor`), głosy przy bramce i pod niebem (`gate`, `stars` w `events.pl.json`). FPS w 41 kadrach:
  najgorsza średnia 70. Użytkownik obejrzał i prosi o scalenie: końcowe sprawdzenia, commit i push na main.
- 22 XII, 16:50: końcowe sprawdzenia: vitest 6916 zielonych (`arenaPerf` czerwony tylko pod obciążeniem, osobno 18/18), e2e 47 testów
  kryjówki, zleceń, M15 i aktu III. Poprawiony błąd: śpiący zleceniodawca (Bajt po `z04`) gubił reakcję na skończoną misję.
- 22 XII, 17:00: serwer dev podawał stary JSON z `src/data` (moduł wirtualny z `tools/i18n/vitePlugin.ts` nie był unieważniany); dodane `handleHotUpdate`.
