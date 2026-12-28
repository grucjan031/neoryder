# Plan prac od 24 XII 2026

Zlecenie właściciela gry. Ten plik jest źródłem prawdy o stanie prac: każdy etap kończy się wpisem w sekcji „Stan”. Praca ma być dokładna, nie szybka.

## Lore (obowiązuje w tekstach)

- **Kurogane Arms:** zła korporacja. Chce przejąć świat i próbuje odkryć, jak tworzyć rezonantów.
- **Rezonanci:** bardzo rzadkie istoty. Większość ludzi uważa je za bajkę.
- **Krąg Echa:** tajne zgromadzenie rezonantów, które chce władzy nad światem.
- **Iskra:** ruch oporu przeciw Kurogane. O Kręgu Echa zna najwyżej zasłyszane legendy.
- **Bohater:** wraz z poziomem jest w kryjówce coraz bardziej poważany.

Zakaz nazw chronionych z `AGENTS.md` obowiązuje bez zmian.

## Kolejka

| Etap | Zadania (równolegle najwyżej 3)                                                      |
| ---- | ------------------------------------------------------------------------------------ |
| 1    | A: silnik spelli i 3 poziomy · B: wieżyczki na kołach i minimapa · C: wydajność      |
| 2    | D: talenty w trzech zakładkach · E: mentor w kryjówce i teksty wg poziomu · F: run31 |
| 3    | J: wielka rozbudowa kryjówki (po E) · G: run32 · I: balans (po A, B i D)             |
| 4    | H: run33 · pula run1–run33 · dopracowanie całości, pełne testy, przegląd, poprawki   |

Obrazy i tekstury: Codex (i Codex wyłącznie do tego), sekwencyjnie, zleca zarządca. Gdy Codex nie ma limitu, obrazy robi lokalne ComfyUI (SDXL; wzór: `tools/textures/perkIconsComfy.py`). Kod, dane, modele i przeglądy robią Claude i jego podagenci.

## Kontrakty

### Spelle (A)

- Moc = wpis w `src/data/powers/<id>.json`. Nowe pole `levels`: dokładnie 3 wpisy `{ description, patches }`; poziom 1 ma puste `patches`, a 2 i 3 są łączne względem poziomu 1 i używają formatu z `patches.md` (`op`, `path`, `value`). Dochodzi też `summary` (jedno zdanie) i `icon` (`powers/<id>`).
- Każdy poziom 2 i 3 zmienia liczby **i** daje coś widocznego (np. drugi wilk, dodatkowy przeskok, wybuch na końcu), a nie samo „+10%”.
- `MetaState.powerLevels?: Record<string, 1 | 2 | 3>`; brak wpisu przy posiadanej mocy oznacza poziom 1. Poziomy zamrażają się w `RunState.powerLevels` na starcie runu i misji.
- `MetaManager.buyPower(id)` i `MetaManager.upgradePower(id)` kupują za NOX. Cennik i minimalny poziom gracza: `src/data/meta/powerShop.json`. Moce znikają z warsztatu jako towar, w warsztacie zostaje sam wybór slotów.
- Sloty: 2 podstawowe, trzeci z perka `thirdPower`. Akcja `power3`, domyślnie klawisz C, wolny przycisk pada ustala wykonawca. `MetaManager.powerSlots` zwraca 2 lub 3.
- Kolejność nakładania: definicja, poziom, talenty, reszta.

| id                | Nazwa                 | Skrót działania                                                                                                                          |
| ----------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `push`            | Rezonans              | istniejące Pchnięcie, startowy                                                                                                           |
| `chain`           | Błyskawica            | istniejąca                                                                                                                               |
| `shockwave`       | Fala uderzeniowa      | istniejąca                                                                                                                               |
| `focus`           | Skupienie             | istniejące spowolnienie czasu                                                                                                            |
| `grab`            | Chwyt i rzut          | istniejący                                                                                                                               |
| `barrier`         | Bariera               | kopuła wokół gracza na kilka sekund, zatrzymuje pociski, a na 3. poziomie wybucha                                                        |
| `fireball`        | Kula ognia            | lecący pocisk z wybuchem i podpaleniem                                                                                                   |
| `timeRewind`      | Prąd czasowy          | cofa gracza po własnym śladzie sprzed kilku sekund, oddaje utracone zdrowie, rani wrogów w miejscu powrotu; widoczny duch wskazuje punkt |
| `heal`            | Leczenie              | leczy od razu i przez chwilę                                                                                                             |
| `quantumAllies`   | Kwantowi pomocnicy    | na 3 s kilku rezonantów z innych światów szarżuje na trafionych wrogów                                                                   |
| `stun`            | Ogłuszenie            | impuls ogłuszający w stożku; bossowie dostają krótkie zachwianie                                                                         |
| `spectralArmor`   | Widmowy pancerz       | kilka sekund redukcji obrażeń                                                                                                            |
| `spectralDaggers` | Widmowe sztylety      | wachlarz sztyletów z krwawieniem                                                                                                         |
| `spectralWolf`    | Wilk z innego wymiaru | niezabijalny wilk, szybko doskakuje do wrogów przez kilka sekund                                                                         |
| `gravityWell`     | Studnia grawitacyjna  | ściąga wrogów w punkt i zgniata                                                                                                          |
| `phaseStep`       | Skok fazowy           | krótka teleportacja z falą w miejscu wyjścia                                                                                             |
| `soulBind`        | Więź                  | łączy kilku wrogów, obrażenia jednego częściowo dostają pozostali                                                                        |

### Talenty (D)

- Trzy zakładki w tej kolejności: **Rezonant** (`resonance`), **Strzelec** (`gunner`), **Walka wręcz** (`blade`). Drzewko `hybrid` znika. Stare talenty przy migracji zapisu znikają, a punkty wracają do puli.
- Każda zakładka ma 3 ścieżki po 5 perków, kupowanych po kolei w obrębie ścieżki. Koszty: 1, 1, 2, 2, 3 (9 punktów na ścieżkę). Limit poziomu rośnie z 20 do 30, więc gracz dostaje 29 punktów i domyka około trzech ścieżek z dziewięciu.
- Każdy perk jest unikalną mechaniką, ma własny obrazek `perks/<id>` i jedno zdanie opisu z liczbami z danych. Perki Rezonanta nie dają nowych spelli.

| Zakładka    | Ścieżka    | Perki 1–5                                                                                                                                                                                                                                                                                                                                                 |
| ----------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rezonant    | Kanał      | `resCapacitor` Kondensator: więcej energii · `resFlow` Przepływ: zabójstwo spellem oddaje część kosztu · `resThirdPower` Trzeci splot: trzecie miejsce na spell · `resBloodCast` Krwawy rezonans: brak energii można dopłacić zdrowiem · `resOverflow` Nadmiar: spell rzucony z pełną energią powtarza się za darmo                                       |
| Rezonant    | Burzyciel  | `resConduct` Przewodnictwo: spelle mocniejsze na celach ze statusem · `resSplit` Rozszczepienie: trafienie spellem razi drugi cel · `resBrittle` Kruchość: cel trafiony spellem dostaje więcej obrażeń od wszystkiego · `resSoulBurst` Wybuch duszy: zabity spellem wybucha · `resCataclysm` Kataklizm: co piąty spell jest darmowy i dwa razy silniejszy |
| Rezonant    | Opiekun    | `resMindShield` Tarcza umysłu: spell daje krótką osłonę · `resPhaseReturn` Odbicie fazowe: odbity pocisk oddaje energię · `resLifeEcho` Echo życia: część obrażeń spelli leczy · `resWarp` Zakrzywienie: przy niskim zdrowiu czas zwalnia · `resAvatar` Awatar Rezonansu: po wydaniu energii kilka sekund darmowych spelli                                |
| Strzelec    | Snajper    | `gunColdBlood` Zimna krew: strzał w głowę chłodzi broń · `gunWeakSpot` Słaby punkt: mocniejsze strzały w głowę · `gunPierce` Przebicie: pociski przechodzą przez pierwszy cel · `gunDeadeye` Martwe oko: chwila celowania ładuje strzał krytyczny · `gunDeathMark` Znak śmierci: zabójstwo strzałem w głowę znaczy następne cele                          |
| Strzelec    | Szturm     | `gunRapidLock` Szybki zamek: większa szybkostrzelność · `gunDualPrimary` Podwójny arsenał: druga broń główna · `gunRunCool` W biegu: doskok zrzuca ciepło · `gunHotBarrel` Gorąca lufa: im cieplejsza broń, tym mocniejsza · `gunOverdrive` Kontrolowane przegrzanie: zamiast blokady chwila strzelania bez ciepła                                        |
| Strzelec    | Saper      | `gunShrapnel` Odłamki: większe wybuchy · `gunThermal` Amunicja termiczna: podpala · `gunArcRelay` Przekaźnik: trafienie w płonący cel razi sąsiada · `gunChainReaction` Reakcja łańcuchowa: płonący wróg po śmierci wybucha · `gunSparkArsenal` Arsenał Iskry: co kilka zabójstw strzał wybuchowy                                                         |
| Walka wręcz | Szermierz  | `melPerfectParry` Idealna parada: szersze okno i energia · `melRiposte` Riposta: cięcie po paradzie dużo mocniejsze · `melReturnFire` Zwrot nadawcy: odbite pociski wracają do strzelca · `melRhythm` Rytm ostrza: kolejne trafienia przyspieszają · `melBladeWave` Burza cięć: koniec kombo wypuszcza falę                                               |
| Walka wręcz | Drapieżnik | `melLightStep` Lekki krok: podwójny skok · `melBloodPulse` Krwawy impuls: zabójstwo wręcz leczy · `melThroatLeap` Skok na gardło: doskok rani i odnawia się po zabójstwie · `melExecutioner` Egzekutor: wcześniejsze egzekucje, po nich odporność · `melFrenzy` Szał: seria zabójstw daje chwilę furii                                                    |
| Walka wręcz | Pancernik  | `melHardGuard` Twarda garda: tańszy i szczelniejszy blok · `melTitanArm` Tytanowe ramię: ciężki cios łamie pancerz · `melBoomerang` Bumerang: rzut ostrzem trafia też w powrocie · `melQuake` Wstrząs: ciężki cios rozchodzi się po ziemi · `melUndying` Nieśmiertelny: raz na pokój śmiertelny cios zostawia 1 zdrowia i odrzuca wrogów                  |

### Mentor (E)

Stary rezonant, dawniej członek Kręgu Echa. Odszedł, gdy zrozumiał, czego Krąg chce. Mieszka w kryjówce, Iskra nie wie, kim był naprawdę. Stacja `mentor`: zakup spelli i ulepszeń, podgląd trzech poziomów, NOX. Dialogi odsłaniają jego przeszłość wraz z poziomem gracza.

### Wielka rozbudowa kryjówki (J)

Polecenie właściciela: „rozbuduj jeszcze bardziej kryjówkę, ma robić wrażenie dużego ruchu oporu”. Kryjówka ma wyglądać jak siedziba setek ludzi, a nie kilkudziesięciu:

- nowe, duże przestrzenie widoczne już od wejścia (np. druga hala peronowa z obozowiskiem i sztandarami, centrum dowodzenia z mapą miasta i radiostacjami, zbrojownia i plac ćwiczeń, szpital polowy, drukarnia ulotek, zajezdnia z przerobionym składem);
- tłum: szkolenia, odprawy, transport rannych i skrzyń, warty, dzieci i życie codzienne; tani w liczeniu (instancje, animacja z dystansu), bez spadku płynności;
- ślady skali ruchu: meldunki z innych komórek, tablica poległych, trasy kurierów, flagi dzielnic, komunikaty radiowe;
- wzrost wraz z postępem: więcej ludzi, sprzętu i zdobycznych rzeczy po misjach, poziomach i ulepszeniach;
- misja M15 (ta sama stacja), testy liczby mieszkańców i nawigacja nadal działają.

### Minimapa i wieżyczki (B)

- Minimapa w rogu HUD: rzut ścian bieżącego poziomu, gracz w środku, wrogowie jako punkty, osobny znak dla elit, bossów i wrogów na innym piętrze, kierunek wyjścia po walce. Włączana w ustawieniach.
- `turret` i `laserTurret` jeżdżą na kołach: wjeżdżają na arenę jak inni wrogowie, zmieniają pozycje między seriami, stają do strzału. Wieżyczki wbudowane w misje (`stationary` w danych miejsca) zostają nieruchome.

## Zasady dla wykonawców

- Każde zadanie we własnym worktree i na własnej gałęzi. Bez `git stash`, bez pushowania, bez podagentów.
- Czysta symulacja bez Three.js i DOM, liczby w danych lub `tuning.ts`, teksty w danych, tłumaczenia angielskie według `localization.md`.
- Mapy: pełna procedura `docs/maps/qa.md`.
- Własne serwery i przeglądarki zamykać po PID zaraz po użyciu. Najwyżej jedna przeglądarka i jeden Blender na wykonawcę.

## Stan

| Zadanie                                       | Stan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A spelle                                      | zrobione, scalone (`a0c72bca`): 17 spelli × 3 poziomy, trzeci slot, cennik, zapis v12, scena `spell-test`; mentor kupuje przez `buyPower`/`upgradePower`                                                                                                                                                                                                                                                                                                                                        |
| B wieżyczki i minimapa                        | zrobione, scalone (`36b044ec`): podwozia na kołach, spawny poza wzrokiem gracza, minimapa z ustawieniami                                                                                                                                                                                                                                                                                                                                                                                        |
| C wydajność                                   | zrobione, scalone: średnia klatka z 40 map 5,5 → 3,4 ms, brak kompilacji shaderów w walce, auto-rozdzielczość; tabela w `docs/wydajnosc-profil-2026-12.md`                                                                                                                                                                                                                                                                                                                                      |
| Obrazki perków i spelli                       | zrobione: 62 w `public/assets/ui/{perks,powers}/`, 27 XII podmienione na wersje Codexa (60); `gunRapidLock` i `gunShrapnel` zostają z ComfyUI, bo filtr generatora Codexa je odrzucił                                                                                                                                                                                                                                                                                                           |
| D talenty                                     | zrobione, scalone: 45 perków, ekran z trzema zakładkami, zapis v13, limit poziomu 30, scena `perk-test`; opis: `docs/systems/talents.md`                                                                                                                                                                                                                                                                                                                                                        |
| E mentor                                      | zrobione, scalone (`fe98ecf6`): Seweryn w dawnej czerpni, panel `mentor`, sala prób, progi szacunku do poziomu 30                                                                                                                                                                                                                                                                                                                                                                               |
| F run31                                       | zrobione, scalone (`cb948b50`): centrum danych modelu Wieszcz; do puli dopiero w etapie 4                                                                                                                                                                                                                                                                                                                                                                                                       |
| J rozbudowa kryjówki                          | zrobione, scalone: Kamienna Dolna, hala z obozem, sztabem, szpitalem, drukarnią i zbrojownią; stan 60–384 osób zależny od postępu; ocena 8,7, do 9 w etapie 4                                                                                                                                                                                                                                                                                                                                   |
| G run32                                       | zrobione, scalone: fabryka chipów „Krzem” z działającą linią; do puli dopiero w etapie 4                                                                                                                                                                                                                                                                                                                                                                                                        |
| I balans                                      | zrobione, scalone (tabele w `docs/systems/combatBalance.md`), bramka F2 zaliczona, blokady na run32, run21 i run2 naprawione. Do oceny ręczną grą: rozjazd ścieżek (Strzelec u bota najsłabszy) i Rezonans na poziomach 20–30                                                                                                                                                                                                                                                                   |
| H run33                                       | zrobione, scalone: Muzeum Dobrej Pamięci; do puli dopiero w etapie 4                                                                                                                                                                                                                                                                                                                                                                                                                            |
| K kryjówka 9/10                               | zrobione, scalone (`20bbcd5d`): cel E, ustępujący przechodnie, zapełnione podłogi, światło, wycinanie wnętrz, kolizje po obrysie, panel Seweryna                                                                                                                                                                                                                                                                                                                                                |
| L poprawki z uwag                             | zrobione, scalone 26 XII (mapy, misje, perki, efekty, straż ruchu kapsuły)                                                                                                                                                                                                                                                                                                                                                                                                                      |
| etap 4                                        | pula run1–run33 w obu sektorach zrobiona (elita bez run12/13/15/21; bot przeszedł 24 z 27 runów na run31–33); czeka: pełne testy z e2e, przegląd całości                                                                                                                                                                                                                                                                                                                                        |
| M przegląd całości                            | zrobione, scalone 26 XII: przejście gry od menu do bossów (PL i EN, 720p i 1080p), poprawki ekranów, HUD, tekstów i Zbrojowni; fabuła spójna. Pełne e2e do puszczenia na końcowej wersji po N i O                                                                                                                                                                                                                                                                                               |
| O balans po PR 136–139                        | zrobione, scalone 27 XII: średni bot na poziomach 20–30 wygrywa 61–68% (było 78%), bossowie na poziomie 30 trwają 34–42 s (było 24 s), Złomiarz nie klinuje się między skrzyniami; otwarte: Rezonans 20–30 za łatwy dla bota (80–90%), do oceny w ręcznej grze; pomiar kontrolny na scalonej wersji (300 runów) dał te same odsetki wygranych i zero zawieszonych runów                                                                                                                         |
| N oprawa misji                                | zrobione, scalone 27 XII: M01, M04, M05, M06, M08 i M10 (oceny ok. 8–8,3); panel celów nie przelicza stylów co klatkę (3–4 ms mniej w misjach)                                                                                                                                                                                                                                                                                                                                                  |
| P oprawa misji, część 2                       | zrobione, scalone 27 XII: M02, M09 i M18 (oceny ok. 8,1–8,3), M07, M13, M16 i M17 (z 5 na ok. 8), posadzki M05 i M08, rampy M01, jaśniejsza M17; ramy wyjścia M12, M13, M17 i M19 przodem do gracza; szyldy, słupki i uśpione wieżyczki we wspólnych siatkach (M20: z 632 na 405 wywołań, M08: z 683 na 621); HUD trybów i misji wpisuje tekst tylko przy zmianie (ok. 5 ms mniej w M04, M16, Szturmie i Kradzieży). Pełny vitest zielony (8290). Czeka: czas klatki misji na wolnym komputerze |
| Ruchy i taktyka wrogów (PR 141 Mikołaja)      | na main 27 XII, pełny vitest zielony (8190); pomiar: bot wygrywa 78% runów zamiast 69%, strzelcy zadają o ok. 30% mniej; wyrównanie w toku (gałąź `balans`, worktree `neoryder-run30`)                                                                                                                                                                                                                                                                                                          |
| O trudność po PR 141–144                      | w toku (gałąź `balans`, worktree `neoryder-run30`): PR 142 Mikołaja naprawił przyczyny spadku obrażeń strzelców, więc zagrożenie Z1–Z10 mierzone i dobierane od nowa na jego wersji                                                                                                                                                                                                                                                                                                             |
| Splasharty komiksowe                          | ZROBIONE 28 XII: wszystkie 57 ekranów ładowania w komiksowym stylu gry, ze scenami z lore                                                                                                                                                                                                                                                                                                                                                                                                       |
| Dźwięki i muzyka z ElevenLabs                 | zrobione, scalone 27 XII: 16 utworów (menu, kryjówka, spokój, skradanie i walka aktów, bossowie, klub; muzyka zaakceptowana przez użytkownika), 356 nowych nagrań (nagranie ma 194 z 214 dźwięków), 22 pętle otoczenia, kroki, buczenie ostrza, drony, tarcza, alarm; synteza zostaje jako zapas. Czeka: odsłuch efektów przez użytkownika; decyzja, czy wygenerować od nowa 128 starych nagrań z planu darmowego                                                                               |
| Q. Muzyka 2 (zlecenie z 27 XII)               | ZROBIONE 28 XII: 15 nowych utworów i nagrany koncert Jarka, warianty dla spokoju, skradania, walki, bossów i menu zmieniają się także w trakcie długiego pobytu; synteza muzyki usunięta (bez pliku gra poprzedni utwór albo jest cisza); do odsłuchu przez użytkownika                                                                                                                                                                                                                         |
| R. Interfejs 2 (zlecenie z 27 XII)            | ZROBIONE 28 XII: przestrzenne szyldy stacji z piktogramami, nowy HUD, wszystkie okienka w jednym komiksowym stylu z obrazami misji i miniaturami broni                                                                                                                                                                                                                                                                                                                                          |
| S. Renderowanie i rdzenie (zlecenie z 27 XII) | ZROBIONE 28 XII: wczytywanie krótsze o 22–44% (kryjówka ok. 15%), klatka krótsza o 7–17% na czterech z siedmiu zmierzonych map, bez kompilacji shaderów w walce; WebGPU i osobny wątek symulacji sprawdzone i odrzucone (`docs/wydajnosc-profil-2026-12.md`)                                                                                                                                                                                                                                    |
| Pełne e2e                                     | przebieg na `1036566f` skończony 27 XII: 99 plików, jedyny błąd `gadgets` poprawiony (za nim stał błąd gry ze zmianą broni w trakcie cięcia, naprawiony); do powtórzenia na końcowej wersji po PR 141, O i P                                                                                                                                                                                                                                                                                    |

## Uwagi do etapu I i 4

Załatwione w L (26 XII): wypadanie z mapy, dziury w granicach M04/M08/M10/M20, migotanie, run31–33, wejścia wrogów w M04 i M15, stroje w M07, zasłanianie ekranu efektami, liczniki perków, fokus płótna, podział `hub.spec.ts`.

Załatwione 27 XII: z dwóch kart XP w nagrodzie zostaje większa; „Testy map” mają tekst angielski.

Otwarte:

- Interfejs na później: pusty ekwipunek i „Menu ulepszeń” w runie mają dużo wolnego miejsca; karty nagród i sklep runu nie mają ikon implantów.
- Migotanie resztkowe: `fus_junction_box` (M17), `gol_alcove` (boss3), panele M03, drobne kreski na kracie w M11.
- Generatory M03, M10 i M20 nie odtwarzają dokładnie swoich plików poziomów (rozjazd sprzed zlecenia).
- `map:qa` ostrzega o pustych połaciach podłogi w run9 i run14 oraz o starszych drobiazgach w run20, run24, run25 i boss6; błędów nie ma.
- Oprawa pozostałych misji: najsłabsze są teraz M07, M13, M16 i M17 (5). W M05 i M08 zostały puste połacie podłogi, dachy M05 są dość ciemne; w M01 `map:qa` zgłasza 2 stare błędy „Schody w drzwiach” (`gates[4]`, `gates[9]`).
- Teksty: „spell” (Seweryn, sala prób) i „moc” (HUD, ekwipunek, sterowanie, talenty) nazywają to samo; ok. 30 miejsc, do decyzji użytkownika, które słowo zostaje.
- Do oceny ręczną grą: rozjazd ścieżek (Strzelec), Rezonans na poziomach 20–30, dźwięki.

Praktyczne:

- Zrzuty map: `mapTour.mjs` uruchamiać z `--wait 5000`, bo światła po teleportacji potrzebują kilku sekund.
- `arenaPerf` puszczać osobno; przy obciążonym komputerze `arenaContainerPort` bywa minimalnie ponad progiem 2 ms.
- Dysk C: bywa prawie pełny; buildy i zrzuty robocze zapisywać na D: i usuwać po pomiarze.
- Po dużym scaleniu sprawdzić, czy graf objął nowe pliki: hook ma limit 600 s.
