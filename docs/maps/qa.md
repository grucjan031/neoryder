# Procedura weryfikacji map

Obowiązuje dla każdej nowej mapy (run, boss, misja) i każdej większej przebudowy, zanim trafi na `main`. Mapa przechodzi dalej dopiero wtedy, gdy oba etapy (A — dane, B — obraz) są czyste i ocena z rubryki (C) osiąga próg zlecenia (domyślnie 8/10).

## A. Kontrola danych (automat)

1. Wygeneruj mapę (`node tools/arenas/run/<id>.mjs` lub odpowiedni generator).
2. `npm run map:qa -- <id>`: wynik audytu geometrii (`src/world/mapAudit*.ts`) i kontroli bezsensów (`src/world/mapQa.ts`) w jednym raporcie. Misje: `npm run map:qa -- m04` (numer albo pełne id poziomu); przebieg `--all` obejmuje tylko mapy runu.
3. Wymagane zero zgłoszeń `error`. Każde `warning` czytam i albo poprawiam, albo zapisuję w `docs/maps/<id>.md` jako świadomy wyjątek z uzasadnieniem.
4. Testy: `npx vitest run tests/unit/<id>Navigation.test.ts tests/unit/mapAudit.test.ts tests/unit/mapQa.test.ts`.

Co łapie automat:

| Reguła                                                           | Bezsens                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `modelFloating`, `modelSunk`, `floatingObject`, `decalFloating`  | obiekt wisi w powietrzu albo jest zapadnięty w podłogę                                                                                                                                                                                                                                                                                                                                                                                                             |
| `modelInWall`, `modelInModel`, `zFighting`                       | przenikanie modeli i ścian, migotanie płaszczyzn                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `modelOverlap`                                                   | dwa modele (także dekoracje bez kolizji) głęboko w sobie: część wspólna > 15% objętości mniejszego albo > 0,15 m w obu osiach poziomych przy wspólnej wysokości; pomija rzecz leżącą na drugiej (±0,05 m), nośniki (`overlapCarrierPatterns`: stoły, blaty, regały, dywany, płaskie < 0,05 m) i pary z `overlapAllowedPairs` w `modelFacing.json`. Różni się od `modelInModel` audytu (tam tylko rekwizyty z kolizją i próg 35% objętości)                         |
| `modelInPassage`                                                 | model albo mebel z kolizji w świetle drzwi lub otworu (0,7–3,3 m, te same otwory co `stairsInDoorway`) albo w pasie 0,8 m przed/za nim, gdy zostaje < 1,2 m lub < szerokość − 0,2 m; pomija płaskie i niskie (< 0,15 m, bez kolizji < 0,4 m), wiszące ≥ 2,1 m i zawieszone na ścianie (spód ≥ 0,5 m nad progiem), okładziny < 0,12 m, okna (bez podłogi przy progu albo z parapetem w płaszczyźnie ściany) oraz skrzydła, bramy i kotary (`passageIgnorePatterns`) |
| `modelFacingWall`                                                | szafa, regał, automat, ekran, kanapa frontem do ściany                                                                                                                                                                                                                                                                                                                                                                                                             |
| `seatWrongSide`                                                  | krzesło po złej stronie biurka/konsoli albo tyłem do niego                                                                                                                                                                                                                                                                                                                                                                                                         |
| `signFacingWall`                                                 | szyld lub plakat obrócony do ściany                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `tiltedModel`                                                    | mebel przechylony lub do góry nogami bez powodu                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `stretchedModel`                                                 | rozciągnięty, przeskalowany model (wygląda tanio)                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `stairsInDoorway`, `stairsNoLanding`, `stairsUnderpass`          | schody w przejściu, w drzwiach, bez podestu, kończące się w ścianie                                                                                                                                                                                                                                                                                                                                                                                                |
| `doorToWall`, `narrowPassage`, `lowHeadroom`, `blockingTheRoute` | drzwi donikąd, za wąsko, za nisko, zablokowana trasa                                                                                                                                                                                                                                                                                                                                                                                                               |
| `placeholderDressing`, `bareRoom`, `emptyRoom`                   | klocki zamiast mebli, puste pomieszczenia                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `repeatedModel`                                                  | kopiuj-wklej tego samego modelu w rzędzie                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `forbiddenColor`, `neonTexts`                                    | czerwień/cyan/magenta w otoczeniu                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `lightBudget`, `darkCombatZone`, `lampWithoutFixture`            | za dużo świateł, ciemna strefa walki, światło bez lampy                                                                                                                                                                                                                                                                                                                                                                                                            |

Celowe wyjątki (np. przewrócony wózek, fałszywy otwór między szafami) zapisuje się w danych mapy jako `auditIgnore: [{ rule, path, reason }]`. QA honoruje wpisy z regułą QA i tą samą ścieżką; pusty `reason` lub `path` to błąd. W generatorach służy do tego `arena.qaIgnore(rule, model, { x, z[, y] }, reason)`, który przy zapisie zamienia pozycję na ścieżkę `decor[i]`/`blocks[i]` (dokładnie jedno trafienie).

## A2. Sonda fizyczna gracza

`node tools/maps/playerProbe.mjs <id...> [--advanced] [--out katalog] [--trace x,y,z]` przechodzi mapę prawdziwym `PlayerController` w świecie fizyki pokoju (chód i skoki w 8 kierunkach; `--advanced` dodaje podwójny skok ze zrywem). Raport:

Kryjówkę sprawdza się tak samo, id `hideout` (sama baza) i `hideout-expanded` (wszystkie rozbudowy i meble po kampanii; `tools/maps/hubRoom.ts`; wrogowie i ich trasy nic tam nie znaczą).

Id misji (`m01`…`m20`) działają tak samo (`tools/maps/missionRoom.ts`); sonda startuje też ze wszystkich punktów kontrolnych. Szybki wariant `--stand` stawia gracza na osiach i przekątnych każdej posadzki i liczy przeloty przez podłogę (wymagane 0).

- **UPADEK, POZA OBRYSEM:** gracz wydostał się z mapy. Zawsze błąd do naprawy; `--trace` wypisuje drogę do wskazanego punktu.
- **PUŁAPKA:** miejsce, z którego nie da się wrócić do startu. Zwykle kieszeń szersza niż 0,7 m za meblem: dosuń mebel do ściany albo zostaw ≥ 1 m.
- **azyl bez wrogów:** obszar, do którego gracz dochodzi, a wrogowie nie mają trasy. Dopuszczalny tylko celowo (tory metra). Przejście między meblami musi mieć ≥ 1 m (kapsuła wroga 0,8 m + luz siatki).
- **nieosiągalna podłoga:** pokój odcięty dla gracza (celowo: cele, klatki).

`node tools/screens/mapTour.mjs <id...> --probe <katalog z --out>` robi zrzuty 2×2 (cztery strony) z równo rozłożonych punktów sondy; `--at "x,z,yaw[,pitch[,y]];…"` pojedyncze kadry, `--live` z wrogami.

## A3. Audyt kolizji

`node tools/maps/collisionAudit.mjs <id...> --probe <katalog z playerProbe --out> [--out katalog] [--top 25]` (skrót `npm run audit:collisions -- <id>`) porównuje fizykę gry z tym, co widać: trójkąty GLB, widoczne bloki, reaktor i mechanizmy. Promienie wychodzą z oczu gracza w miejscach, do których doszła sonda.

- **Strzał zablokowany w powietrzu:** kula staje dalej niż 0,15 m od widocznej powierzchni. `UKRYTY` oznacza blok bez modelu lub większy od niego: popraw go w generatorze albo ustaw `bullets: false`. `kształt …` to przybliżenie siatki modelu; do ok. 0,3 m jest dopuszczalne (duże skosy i łuki mają własną, uproszczoną siatkę).
- **Przestrzał przez widoczny model:** brak kształtu lub `blocksBullets: false`. Zawsze błąd, poza liśćmi, wodą i światłem.
- **Gracz wchodzi w model:** duża dekoracja bez bloku kolizji. Dodaj blok `visible: false` dopasowany do modelu.
- **Niewidzialna ściana dla ciała:** kapsuła staje dalej niż 0,35 m od widocznej powierzchni. Dopuszczalna przy granicy mapy i przy okrągłych lub ażurowych modelach.

Nowy albo zmieniony GLB wymaga `node tools/maps/bakeDecorShapes.mjs <model…>`; bez kształtu kule przelatują przez model, a test `bulletBlockers` nie przechodzi.

## A4. Audyt migotania

`node tools/maps/coplanarAudit.mjs <id...> --probe <katalog z playerProbe --out>` szuka dwóch widocznych powierzchni z różnych materiałów w jednej płaszczyźnie (także wewnątrz jednego GLB), patrząc promieniami z oczu gracza. Parę wewnątrz modelu rozsuwa `node tools/maps/separateModelSeams.mjs <model…>`: uruchom je po każdym eksporcie z Blendera, przed `bakeDecorShapes.mjs`; lampy ze spodem w `y = 0` z `--hanging`. Bryły mapy rozsuwa sama gra (`src/world/blockSeams.ts`). Zostaje para model i bryła: tę odsuń w generatorze o co najmniej 3 mm. Trafienia, w których oko stoi wewnątrz modelu, pomiń.

## B. Kontrola obrazu (oko, nie automat)

Przed zrzutami **restart vite** (serwer trzyma stary JSON pokoju i materiałów). Zrzuty: `node tools/screens/<id>Shots.mjs` — co najmniej dwa ujęcia na pomieszczenie (od wejścia i z przeciwnej strony) plus przejścia między poziomami. Zrzuty oglądam sam (podagenci mają niską czułość przy arkuszach). Przy każdym pomieszczeniu sprawdzam listę:

- [ ] **Orientacja:** meble frontem do użytkownika, krzesła przy biurkach, ekrany i plakaty licem do pokoju, łóżka wezgłowiem do ściany, drzwi szaf od strony pokoju.
- [ ] **Grawitacja:** nic nie wisi, nic nie tonie, rzeczy leżą na blatach, a nie przenikają ich.
- [ ] **Przejścia:** schody prowadzą do drzwi, a nie w nie; przejście ma co najmniej 1,2 m; brak progów, o które gracz się zatrzymuje; podesty przed i za schodami.
- [ ] **Modele:** brak brzydkich, prostych lub rozciągniętych modeli w pierwszym planie; brak gołych brył udających mebel; tekstury nie rozmyte i nie rozciągnięte.
- [ ] **Ściany i sufity:** brak pustych, gładkich ścian dłuższych niż ~6 m bez detalu; widoczne fugi, listwy, dekoracje; brak dziur w narożnikach i szczelin z widokiem na pustkę.
- [ ] **Światło:** każde pomieszczenie czytelne; źródło światła ma oprawę; kluczowe światła mają `priority`; brak przepaleń i czarnych dziur.
- [ ] **Kolory:** brak czerwieni, cyanu i magenty w otoczeniu.
- [ ] **Teksty:** napisy czytelne, bez literówek, w drzwiach nic nie znika (bryła drzwi zasłania y < 3 m).
- [ ] **Sens miejsca:** wiadomo, do czego służy pomieszczenie; rozkład mebli logiczny (kuchnia ma blat i zlew, biuro ma biurko z krzesłem itd.); easter eggi da się zauważyć.
- [ ] **Rozgrywka:** osłony w strefach walki, spawny poza zasięgiem wzroku, wyjście czytelne.

Znalezione błędy zapisuję w liście poprawek, poprawiam generator, regeneruję mapę i wracam do punktu A.

## C. Rubryka oceny (0–10)

| Kryterium                                      | Waga |
| ---------------------------------------------- | ---- |
| Brak bezsensów (A i B czyste)                  | 2    |
| Detal i gęstość, żadnego słabego pomieszczenia | 2    |
| Nastrój, światło, spójność z motywem           | 2    |
| Czytelność nawigacji i rozgrywki               | 2    |
| Charakter, historia miejsca, easter eggi       | 2    |

Jeden poważny bezsens widoczny w pierwszym planie (obrócona szafa, schody w drzwiach, latający mebel) obniża ocenę do co najwyżej 7, dopóki nie zostanie poprawiony. Ocenę i znane słabe miejsca zapisuję w `docs/maps/<id>.md`.
