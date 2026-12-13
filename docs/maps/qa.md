# Procedura weryfikacji map

Obowiązuje dla każdej nowej mapy (run, boss, misja) i każdej większej przebudowy, zanim trafi na `main`. Mapa przechodzi dalej dopiero wtedy, gdy oba etapy (A — dane, B — obraz) są czyste i ocena z rubryki (C) osiąga próg zlecenia (domyślnie 8/10).

## A. Kontrola danych (automat)

1. Wygeneruj mapę (`node tools/arenas/run/<id>.mjs` lub odpowiedni generator).
2. `npm run map:qa -- <id>`: wynik audytu geometrii (`src/world/mapAudit*.ts`) i kontroli bezsensów (`src/world/mapQa.ts`) w jednym raporcie.
3. Wymagane zero zgłoszeń `error`. Każde `warning` czytam i albo poprawiam, albo zapisuję w `docs/maps/<id>.md` jako świadomy wyjątek z uzasadnieniem.
4. Testy: `npx vitest run tests/unit/<id>Navigation.test.ts tests/unit/mapAudit.test.ts tests/unit/mapQa.test.ts`.

Co łapie automat:

| Reguła | Bezsens |
|---|---|
| `modelFloating`, `modelSunk`, `floatingObject`, `decalFloating` | obiekt wisi w powietrzu albo jest zapadnięty w podłogę |
| `modelInWall`, `modelInModel`, `zFighting` | przenikanie modeli i ścian, migotanie płaszczyzn |
| `modelFacingWall` | szafa, regał, automat, ekran, kanapa frontem do ściany |
| `seatWrongSide` | krzesło po złej stronie biurka/konsoli albo tyłem do niego |
| `signFacingWall` | szyld lub plakat obrócony do ściany |
| `tiltedModel` | mebel przechylony lub do góry nogami bez powodu |
| `stretchedModel` | rozciągnięty, przeskalowany model (wygląda tanio) |
| `stairsInDoorway`, `stairsNoLanding`, `stairsUnderpass` | schody w przejściu, w drzwiach, bez podestu, kończące się w ścianie |
| `doorToWall`, `narrowPassage`, `lowHeadroom`, `blockingTheRoute` | drzwi donikąd, za wąsko, za nisko, zablokowana trasa |
| `placeholderDressing`, `bareRoom`, `emptyRoom` | klocki zamiast mebli, puste pomieszczenia |
| `repeatedModel` | kopiuj-wklej tego samego modelu w rzędzie |
| `forbiddenColor`, `neonTexts` | czerwień/cyan/magenta w otoczeniu |
| `lightBudget`, `darkCombatZone`, `lampWithoutFixture` | za dużo świateł, ciemna strefa walki, światło bez lampy |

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

| Kryterium | Waga |
|---|---|
| Brak bezsensów (A i B czyste) | 2 |
| Detal i gęstość, żadnego słabego pomieszczenia | 2 |
| Nastrój, światło, spójność z motywem | 2 |
| Czytelność nawigacji i rozgrywki | 2 |
| Charakter, historia miejsca, easter eggi | 2 |

Jeden poważny bezsens widoczny w pierwszym planie (obrócona szafa, schody w drzwiach, latający mebel) obniża ocenę do co najwyżej 7, dopóki nie zostanie poprawiony. Ocenę i znane słabe miejsca zapisuję w `docs/maps/<id>.md`.
