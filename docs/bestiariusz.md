# Bestiariusz — 52 rodzaje wrogów (plan)

Decyzja właściciela (2026-12-08): **co najmniej 50 rodzajów wrogów**, pogrupowanych w rodziny. W rodzinie
zachowanie może być podobne, ale **model musi się znacząco różnić** (rozpoznanie po sylwetce z 20 m). Przegląd stanu
wyjściowego: `docs/przeglad-przeciwnikow.md`.

Zasady:

- Każdy wróg ma **własny model** (osobny GLB albo wyraźnie inny zestaw elementów na wspólnym szkielecie CC0).
- Każdy wróg ma **jedną rzecz, na którą gracz reaguje inaczej** (kolumna „Kontra”).
- Kolor wrogów: czerwień (zarezerwowana). Frakcje różnią się kształtem, materiałem i akcentem drugorzędnym
  (bursztyn, zieleń, biel), nie zmianą koloru wroga.
- Kolumna **Zakres**: **D** = wariant danych na istniejącym archetypie (JSON + model), **M** = potrzebna nowa mechanika
  w kodzie (wspólna dla kilku wrogów — wypisana w „Nowe mechaniki”).

Frakcje: **Kurogane** (uliczny korpo-gang), **Bulwar** (najemnicy portowi), **Helixa** (korporacja biotech),
**Orbis** (korporacja sieci i maszyn), **Chór** (sekta z targu), **Okazy** (bio-eksperymenty, chimery).

## 1. Napastnicy — wręcz, lekcy

| #   | Wróg                          | Frakcja  | Zachowanie                                        | Kontra                             | Sylwetka                                          | Zakres                |
| --- | ----------------------------- | -------- | ------------------------------------------------- | ---------------------------------- | ------------------------------------------------- | --------------------- |
| 1   | Szturmowiec (`assaulter`) ✓   | Kurogane | dobiega i bije                                    | strzał, parowanie                  | bazowy żołnierz w hełmie                          | istn.                 |
| 2   | Łowca (`hunter`) ✓            | Kurogane | zawsze z flanki, nie gubi tropu, zryw przy flance | obrót, odejście od ścian           | smukły, płaszcz, pazur na przedramieniu           | M (zryw)              |
| 3   | Rozstrojony (`rozstrojony`) ✓ | Chór     | chaotyczny zygzak, nagłe zatrzymania              | strzał w chwili zatrzymania        | zepsuty, kable, pęknięty hełm                     | M (zygzak)            |
| 4   | Kamikadze (`bomber`) ✓        | Bulwar   | biegnie, wybucha przy graczu (zapowiedź 0,6 s)    | zabić z dystansu, doskok w bok     | gruby, beczki ładunków na plecach, migające diody | M (wybuch)            |
| 5   | Skoczek (`leaper`) ✓          | Kurogane | z 6 m doskok z ciosem                             | doskok w bok w chwili wybicia      | długie nogi, sprężyny w łydkach                   | M (doskok)            |
| 6   | Ostrzarz (`bladeDancer`) ✓    | Kurogane | szybkie kombo 3 cięć                              | parowanie (łatwe okno)             | dwa krótkie ostrza, lekka zbroja                  | D                     |
| 7   | Łańcuchowiec ✓                | Bulwar   | z 10 m przyciąga gracza linką                     | zejść z linii, przerwać strzałem   | hak na łańcuchu, kamizelka portowa                | M (przyciąganie)      |
| 8   | Cień (`shade`) ✓              | Chór     | niewidzialny w ruchu, widać tylko w ataku         | słuchać kroków, strzał w zapowiedź | wysoki, chudy, migotanie                          | M (kamuflaż)          |
| 9   | Mnich Chóru ✓                 | Chór     | robi unik w bok przed pierwszym strzałem          | zmylić strzałem, potem seria       | szata, maska-dzwon                                | M (unik)              |
| 10  | Szczur tunelowy ✓             | Bulwar   | wyskakuje z włazów, niski                         | patrzeć pod nogi, wręcz            | niski, maska gazowa, latarka czołowa              | M (wyłażenie z włazu) |

## 2. Ciężcy

| #   | Wróg                      | Frakcja  | Zachowanie                                              | Kontra                           | Sylwetka                              | Zakres      |
| --- | ------------------------- | -------- | ------------------------------------------------------- | -------------------------------- | ------------------------------------- | ----------- |
| 11  | Egzekutor (`executor`) ✓  | Kurogane | ciężki cios, paruje lekkie                              | ciężkie ciosy, strzały           | istn.                                 | istn.       |
| 12  | Tarczownik (`shielder`) ✓ | Kurogane | tarcza z przodu 120°                                    | flanka, ciężki cios              | istn.                                 | istn.       |
| 13  | Chimera (`chimera`) ✓     | Okazy    | skrada się, sprint, dezorientacja                       | czytać zamach                    | istn.                                 | istn.       |
| 14  | Taran (`ram`) ✓           | Bulwar   | szarża w linii prostej, ogłuszony po uderzeniu w ścianę | doskok w bok, wciągnąć na ścianę | pochylony, hełm-klin, pancerz barkowy | M (szarża)  |
| 15  | Miażdżyciel ✓             | Kurogane | uderzenie w ziemię, fala na 5 m                         | skok nad falą                    | młot dwuręczny, masywny               | M (fala)    |
| 16  | Pancernik (`carapace`) ✓  | Helixa   | odporny z przodu na wszystko, słaby plecak z tyłu       | zajść od tyłu                    | skorupa jak żółw, świecący plecak     | D (strefy)  |
| 17  | Kolos ✓                   | Orbis    | duży, rzuca przedmiotami z otoczenia                    | osłona, strzał w głowę           | 2,6 m, egzoszkielet                   | M (rzut)    |
| 18  | Bastion ✓                 | Orbis    | rozstawia barierę dla strzelców za nim                  | zniszczyć emiter bariery         | plecak z masztem-emiterem             | M (bariera) |

## 3. Strzelcy

| #   | Wróg                               | Frakcja  | Zachowanie                                           | Kontra                             | Sylwetka                     | Zakres                            |
| --- | ---------------------------------- | -------- | ---------------------------------------------------- | ---------------------------------- | ---------------------------- | --------------------------------- |
| 19  | Strzelec (`gunner`) ✓              | Kurogane | serie z 7–11 m, osłony                               | osłona, flanka                     | istn.                        | istn.                             |
| 20  | Ochroniarz Helixy (`helixGuard`) ✓ | Helixa   | twardy strzelec, słaby na ostrze                     | dobiec i ciąć                      | + widoczna płyta z przodu    | istn.                             |
| 21  | Snajper (`sniper`) ✓               | Orbis    | laser, jeden mocny strzał                            | zejść z linii                      | istn.                        | istn.                             |
| 22  | Granatnik (`grenadier`) ✓          | Bulwar   | rzuca granat za osłonę (łuk)                         | uciec ze strefy, zestrzelić granat | pas granatów, ciężki plecak  | M (granat — z rzutu Sanitariusza) |
| 23  | Ciężki karabin (`heavyGunner`) ✓   | Kurogane | długi ogień przygważdżający, wolny obrót             | flanka, przerwa po serii           | minigun, taśma amunicyjna    | D (długa seria)                   |
| 24  | Strzelba (`shotgunner`) ✓          | Bulwar   | z bliska rozrzut + odrzut gracza                     | trzymać dystans                    | krótka strzelba, płaszcz     | D                                 |
| 25  | Miotacz ✓                          | Kurogane | stożek ognia, podpala                                | dystans                            | butle na plecach, maska      | M (stożek)                        |
| 26  | Moździerzowiec (`mortarman`) ✓     | Orbis    | pocisk po wysokim łuku nad osłoną, znacznik na ziemi | wyjść ze znacznika                 | moździerz na plecach, antena | M (granat + znacznik)             |
| 27  | Znacznik ✓                         | Orbis    | oznacza gracza laserem: sojusznicy +30% obrażeń      | zabić pierwszy                     | lornetka-wizor, peleryna     | M (oznaczenie)                    |
| 28  | Rakietnik (`rocketeer`) ✓          | Bulwar   | wolna rakieta namierzana                             | zestrzelić rakietę, osłona         | wyrzutnia na ramieniu        | M (rakieta jako cel)              |
| 29  | Pistolero (`pistolero`) ✓          | Chór     | dwa pistolety, strzela w biegu bokiem                | przewidzieć tor                    | długi płaszcz, kapelusz      | D                                 |
| 30  | Minerka (`minelayer`) ✓            | Bulwar   | stawia miny na trasie gracza                         | patrzeć pod nogi, zestrzelić minę  | skrzynki min na pasie        | M (miny)                          |

## 4. Wsparcie

| #   | Wróg                         | Frakcja  | Zachowanie                                | Kontra                                       | Sylwetka                            | Zakres              |
| --- | ---------------------------- | -------- | ----------------------------------------- | -------------------------------------------- | ----------------------------------- | ------------------- |
| 31  | Sanitariusz (`helixMedic`) ✓ | Helixa   | **leczy wrogów** (wiązka)                 | zabić pierwszy                               | istn. + zbiornik z wiązką           | M (leczenie)        |
| 32  | Truciciel (`poisoner`) ✓     | Helixa   | rzuca truciznę (mgła z Sanitariusza)      | wyjść z mgły                                 | kanistry, wąż                       | D (przeniesienie)   |
| 33  | Osłaniacz (`warden`) ✓       | Orbis    | tarcza energetyczna na najbliższego wroga | zabić osłaniacza, tarcza znika               | dysk-emiter na plecach              | M (tarcza na innym) |
| 34  | Sygnalista (`signaler`) ✓    | Kurogane | aura: wrogowie w 8 m szybsi o 25%         | zabić pierwszy                               | flaga/bęben, megafon                | M (aura)            |
| 35  | Wzywacz (`caller`) ✓         | Orbis    | przyzywa 2 drony co 12 s                  | zabić, zanim wezwie                          | stacja dokująca na plecach          | M (przyzwanie)      |
| 36  | Inżynier (`engineer`) ✓      | Bulwar   | stawia wieżyczkę                          | zniszczyć wieżyczkę albo inżyniera w trakcie | skrzynia narzędzi, hełm spawalniczy | M (stawianie)       |
| 37  | Zagłuszacz ✓                 | Orbis    | strefa 6 m wyłącza moce gracza            | walczyć bronią, zabić z dystansu             | maszt zagłuszający                  | M (strefa)          |

## 5. Maszyny

| #   | Wróg                           | Frakcja | Zachowanie                              | Kontra                  | Sylwetka                       | Zakres                              |
| --- | ------------------------------ | ------- | --------------------------------------- | ----------------------- | ------------------------------ | ----------------------------------- |
| 38  | Wieżyczka (`turret`) ✓         | Orbis   | stała, seria                            | flanka                  | istn.                          | istn.                               |
| 39  | Dron (`drone`) ✓               | Orbis   | krąży, serie                            | zestrzelić, EMP         | istn.                          | istn.                               |
| 40  | Haker (`hacker`) ✓             | Orbis   | zagłusza gracza                         | przerwać celowanie      | nowy kadłub: spodek z talerzem | istn. (nowy model)                  |
| 41  | Rój mini-dronów ✓              | Orbis   | 6–8 słabych, otaczają                   | EMP, broń z rozrzutem   | małe kule z rotorami           | M (rój)                             |
| 42  | Dron kamikadze (`bombDrone`) ✓ | Bulwar  | nurkuje na gracza i wybucha             | zestrzelić w locie      | dron z ładunkiem pod spodem    | M (wybuch — wspólne z #4)           |
| 43  | Pająk ✓                        | Orbis   | 4 nogi, skacze między osłonami, strzela | strzał w nogi/odwłok    | czworonożny robot              | M (skok)                            |
| 44  | Mech-strażnik (elita) ✓        | Orbis   | dwunożny, rakiety + karabin             | słaby punkt — chłodnice | 3 m, kokpit                    | M (słaby punkt)                     |
| 45  | Dron-tarcza (`shieldDrone`) ✓  | Orbis   | wisi przed wrogiem i łapie pociski      | zestrzelić/EMP, flanka  | płaski panel z rotorami        | M (tarcza na innym — wspólne z #33) |
| 46  | Wieżyczka laserowa ✓           | Helixa  | wiązka ciągła, obraca się wolno         | przebiec pod wiązką     | kopuła z soczewką              | M (wiązka ciągła)                   |

## 6. Specjalni i Okazy

| #   | Wróg                          | Frakcja | Zachowanie                           | Kontra                               | Sylwetka                         | Zakres           |
| --- | ----------------------------- | ------- | ------------------------------------ | ------------------------------------ | -------------------------------- | ---------------- |
| 47  | Mignięcie (`blinker`) ✓       | Chór    | teleportuje się za plecy gracza      | obrót, słuchać sygnału               | szata z rozciętym światłem       | M (teleport)     |
| 48  | Iluzjonista (`illusionist`) ✓ | Chór    | tworzy 2 kopie-hologramy             | znaleźć prawdziwego (cień na ziemi)  | maska z trzema twarzami          | M (kopie)        |
| 49  | Łapacz ✓                      | Bulwar  | rzuca sieć, unieruchamia na 1,5 s    | doskok przy rzucie, przeciąć ostrzem | wyrzutnia sieci, płaszcz         | M (sieć)         |
| 50  | Pochłaniacz ✓                 | Helixa  | pochłania strzały i oddaje wybuchem  | ostrze albo przerwa w strzelaniu     | przezroczysty zbiornik na piersi | M (pochłanianie) |
| 51  | Matka roju ✓                  | Okazy   | po śmierci rozpada się na 3 Pełzacze | rozrzut/obszar                       | pękata, z kokonami               | M (rozpad)       |
| 52  | Pełzacz (`crawler`) ✓         | Okazy   | mały, szybki, nisko                  | strzał w dół, wręcz                  | czworonożny, mały                | D (+model)       |

## Nowe mechaniki (wspólne)

Zryw/doskok (#2, #5, #43), zygzak (#3), wybuch przy celu (#4, #42), przyciąganie (#7), kamuflaż (#8),
unik przed strzałem (#9), wyłażenie z włazu (#10), szarża (#14), fala obszarowa (#15), rzut przedmiotem (#17),
bariera (#18), granat/łuk z znacznikiem (#22, #26), stożek (#25), oznaczenie celu (#27), rakieta-cel (#28),
miny (#30), leczenie (#31), tarcza na sojuszniku (#33, #45), aura (#34), przyzwanie (#35, #36),
strefa bez mocy (#37), rój (#41), słaby punkt (#16, #44), wiązka ciągła (#46), teleport (#47), kopie (#48),
sieć (#49), pochłanianie (#50), rozpad po śmierci (#51).

Wdrożone: leczenie wiązką (#31, B-Z13: blok `heal` archetypu `medic`, opis w `docs/systems/enemies.md`); ukrycie (#8, #47, #48, B-Z17: bloki `cloak`, `blink`, `decoys`, opis w `docs/systems/enemies.md`). Pula Chóru nie istnieje, więc trafili do Kurogane.
Partia 6 (#7, #9, #10, #15, #25, #49, B-Z19): bloki `pull`, `dodge`, `burrow`, `shockwave` (Szturmowiec) i `cone`, `net` (Strzelec); opis w `docs/systems/enemies.md`. Mnich trafił do Kurogane (brak puli Chóru).
Partia 7 (#17, #18, #27, #37, #50, #51, B-Z20): bloki `throw` (Szturmowiec, rzut skrzynią po łuku), `nullZone`, `absorb`, `splitOnDeath` (Szturmowiec) i `barrier`, `mark` (Strzelec); opis w `docs/systems/enemies.md`. Orbis, Helixa i Okazy nie mają własnych pul, więc wszyscy sześciu trafili do Bulwaru.

## Podsumowanie wdrożenia

**Wdrożone: 52 z 52 rodzajów** (każdy ma własny model, wpis w danych i mechanikę z kolumny „Zakres”).

**Dźwięki własne (S1).** Wszystkie rodzaje `enemy_telegraph` mają reguły i napisy PL/EN.
Leczenie, znikanie, hologramy, namierzanie i wejście w strefę zagłuszania mają osobne sygnały.
Hak, sieć i stożek nadal dzielą sygnał celowania, a fala Miażdżyciela i wyładowanie
Pochłaniacza korzystają z ostrzeżenia o ciężkim ciosie. Szczegóły w [opisie audio](systems/audio.md).

Czego brakuje do pełnej ekspozycji frakcji:

- pul sektorowych dla Orbis, Helixa, Chóru i Okazów (wrogowie tych frakcji siedzą w Kurogane i Bulwarze),
- ręcznej oceny „feel” w grze (liczby z danych, strojone tylko testami i zrzutami).

## Kolejność wdrożenia

1. **Modele** dla wrogów, którzy dziś dzielą model (Łowca, Rozstrojony, Haker, bossowie) — zlecenie B-Z9.
2. **Warianty danych (D)** — #6, #16, #23, #24, #29, #32, #52: tylko JSON + model.
3. **Mechaniki partiami po 4–6**, każda partia z modelami i sceną testową:
   wybuch + doskok + szarża (#4, #5, #14, #42) → granat + miny + rakieta (#22, #26, #28, #30) →
   wsparcie (#31, #33, #34, #35, #36, #45) → ukrycie (#8, #47, #48) → maszyny (#41, #43, #44, #46) → reszta.
4. Pule wrogów w sektorach i dyrektorze (`threatCost`) — po każdej partii, z testem balansu.
