# Misje fabularne

## Wybór w kryjówce

Karta na [tablicy misji](hub.md#tablica-misji) pokazuje ilustrację, tytuł, pierwsze zdanie `summary`, etykietę pierwszego obowiązkowego celu z `objectives`, wybrany poziom zagrożenia i nagrodę `rewards.firstClear.data`. Po ukończeniu podaje też procent zwykłej nagrody za powtórkę. Pełny opis jest w odprawie. Brak `level` oznacza „Wkrótce”, a niespełnione `requires` blokują odprawę i start, pozostawiając podgląd z nazwami wymaganych misji. Zlecenia pojawiają się po przyjęciu i korzystają z osobnej listy ukończeń.

## Bramka krzywej R28-M

`npm run balance:missions` wylicza [werdykt dla 20 misji](../balance-misje.md#bramka-krzywej-r28)
według `src/data/balance/missionCurve.json`. Średnia utrata HP na starcie ma wynosić
65–135% bazy `90 + 4 × (numer − 1)`. Do trzech uzasadnionych oddechów ma minimum
40% bazy, a finały aktów mają maksimum 180%. Żadna ścieżka w pojedynczym
starciu nie może przekroczyć 400% HP. Średnia z misji każdego kolejnego aktu
musi wzrosnąć o co najmniej 5%. Test `missionCurve.test.ts` obejmuje M01–M20,
oba wzrosty średniej i werdykt kampanii. W R28-M kampania zalicza bramkę.
Średnie aktów wynoszą kolejno 106,7%, 113,2% i 119,3% HP. Najwyższa strata
to 373,0% HP w M15 (`napor`, Ostrze). Obrona trwa nadal 72 s, a po pierwszej
turze wraca pojedynczy strzelec. M16 pozostaje oddechem, M20 finałem.
M07 daje oddech po Brandcie, a M13 korzysta z limitu finału. W M11–M13 presję
zwiększa skład fal przy niezmienionych oknach procedur. Raport ocenia całą kampanię.

Opcjonalne `objectiveNpcs[].look` dobiera strój cywila przy celu. Pola `torso`, `prop`, `shade`
i `headwear` odpowiadają wariantom widoku kryjówki. Misje obsługują również `headwear: "hair_bob"`.
`seated` określa siedzisko i animację. W M16 Marta siedzi przy biurku w czwartym rzędzie,
w oliwkowym żakiecie, z kasztanowymi włosami do żuchwy.

## M20 — Cisza

Po M19 Kurier dociera do hali Korony. Pierwszy oddział blokuje dostęp do portu.
Cztery wieżyczki mają osobne spotkanie. Zniszczenie ich przed podłączeniem
nośnika daje 30 NOX. Przytrzymanie E przez 1,5 s podłącza nośnik. W czasie
zagłuszenia działają ostrze i broń. Bajt potrzebuje 28 sekund połączenia w
promieniu 4 m. Haker przy porcie zatrzymuje postęp. Po wyzerowaniu HP portu
przytrzymanie E przywraca połączenie bez utraty przesłanej części.
Transfer bez resetu daje 40 dodatkowych NOX. Po śmierci próba liczy się od punktu kontrolnego. Początek zagłuszenia kończy aktywne moce, upuszcza obiekt chwytu i kasuje wciśnięcia z hitstopu. Stacja serwisowa przejmuje drugi slot mocy w swoim zasięgu.

Dysonans kończy takt oddziału. Co 0,4 s gaśnie kolejna wieżyczka. Rdzeń traci
osłonę i opada w zasięg ostrza. Jego zniszczenie wyłącza pola elektryczne
i otwiera biuro. Podejście do biurka rozpoczyna transmisję. Rozmowa odbywa się w zadaszonym gabinecie z panoramiczną szybą. Sarnecki siedzi przy lampce biurkowej. Misja rozlicza 200 NOX po opróżnieniu radia lub upływie 60 s od rozpoczęcia transmisji. Wpis M20 w `campaign.completed` oznacza ukończenie kampanii.
Na Kamiennej Ida jest przy beczce Tomasza, a przy tablicy pojawia się epilog.

## M11 — Nadajnik

Po Archiwum tablica odblokowuje dachy Bulwaru. Bufor na łączniku jest opcjonalny.
Przed startem wydłuża osłonę z 20 do 35 s. Obejście wykonane przed końcem
transmisji daje 20 NOX. Konsola wymaga 2 s przytrzymania E. Przesył trwa
210 s przy trzech węzłach. Przy dwóch działa z szybkością 70%, przy jednym
40%, a przy trzech awariach zatrzymuje się. Ponad 20 s jednoczesnej awarii
kończy próbę. Naprawa wymaga 2 s ciągłej interakcji w promieniu 2 m.
Przy konsoli i wyłączonej skrzynce interakcja korzysta z przypisania drugiej
mocy (domyślnie E). W HUD litery P, W i Z wskazują stan każdej skrzynki.

Sabotażyści kierują się na najbliższy czynny węzeł w promieniu 40 m. Wiązka
hakera korzysta z tego samego wyboru celu i raycastu co zwykły atak.
Przy 35% i 70% zapisuje się punkt powrotu. Po wznowieniu węzły mają pełne HP,
a spotkania uruchomione na danym progu mogą wystartować ponownie.
Wcześniejsza utrata premii pozostaje zapisana z checkpointem. Za utrzymanie
co najmniej dwóch węzłów gracz dostaje Rdzeń. Pierwsze ukończenie daje
dodatkowo 105 NOX. Komendy diagnostyczne to `uplink status`,
`uplink down <id>` i `uplink skip <0-1>`.

## M09 — Brat

Akt II, liniowy Bulwar, Nadia od początku. Trzy kwestie odprawy, sześć debriefu,
reszta odprawy i dialogi misji na wyzwalaczach sekcji, checkpointów, spotkań
i celów. Nagranie pokazu cytuje Bajt. Scenariusz nie ma osobnego interludium.
Pierwsze ukończenie: 130 NOX. Tymczasowe `requires` to M07:
M08 powstaje w osobnym worktree, a walidator odrzuca brakującą definicję.
Przy integracji M08 zmienić wymaganie na `m08-kwarantanna` oraz asercję M09
i przygotowanie kampanii w `missionM09.spec.ts`.

Cele: `tymon` (`subdue`) → `opaska` (`interact`, 1,5 s) → `brama`
(`defend`, 60 s w promieniu 8 m, trzy fale) → `exit` (2 s). Nowy `subdue`
ma `targetName`, `hpFraction` (0,15), `neutralizeWith` i `timeLimitS` (10).
Próg ogranicza końcowe obrażenia po redukcjach i zachowuje wcześniejsze fazy bossa;
także cios Nadii, status lub nadmiar obrażeń nie zabija obezwładnionego.
Tymon pozostaje w stanie `stunned` z pozą powalenia, bez ruchu i ataków.
Opaska używa rzeczywistej pozycji celu i standardowej interakcji przez obecność.
Zegar w HUD liczy czas symulacji; pauza nie zużywa limitu. Przekroczenie limitu
lub zdarzenie śmierci Tymona usuwa próbę i wraca do kryjówki bez nagród.
Porażka czasowa ma pierwszeństwo przed ukończeniem opaski w tym samym kroku.
Przełamanie zgłasza `boss:defeated` (pokonanie bez śmierci), żeby pilna kwestia
Wolana wyczyściła kolejkę radia; spotkanie pozostaje aktywne do założenia opaski.

Śmierć gracza korzysta ze standardowych checkpointów misji liniowej.
Odrodzenie/wczytanie przed opaską cofa przełamanie i odtwarza całego bossa;
po opasce pojmanie pozostaje zapisane. Nie zmieniono wersji zapisu ani kodu
`RoomScene`, sojuszników i bossa. Lokalny adapter opisuje `docs/api.md`.
Dedykowane lustrzane moce Akordu, opcjonalne premie projektorów/techników,
animacja transportu oraz zmiany wystroju kryjówki pozostają poza tą wersją.

## M10 — Archiwum

Misja liniowa aktu II na Tarasie: `sluza` (`interact`, 2 s), `transfer`
(`defend`: podłączenie 2 s, pobieranie 30 s, promień 6 m, fale przy 10/50%),
`rdzen` (`sabotage`, 3 s + zapalnik 5 s), `exit` (3 s po pokonaniu blokady).
Pierwsze ukończenie: 140 NOX. Trzy kwestie odprawy, sześć
debriefu, bez interludium (scenariusz nie przewiduje osobnego). Pozostała
odprawa i dialogi są w radiu sekcji, checkpointów i celów; ujawnienie autorstwa
Wolan pada przy 50% transferu. Nie ma fizycznej drużyny, Bajt prowadzi radiowo.

**Integracja kampanii:** docelowo `requires: ["m09-brat"]`. W tym worktree brak
M09, a `loadMissionDefinitions` odrzuca nieznane wymagania, dlatego tymczasowo
M10 wymaga `m07-nocny-dyzur`. Po scaleniu M09 zmienić wymaganie w generatorze,
wygenerować JSON i zmienić asercję w `missionM10Level.test.ts`.

Opcjonalne `defend.progressLabel` i `defend.pausedLabel` zmieniają podpis paska
postępu w HUD (domyślnie „Transfer”); M15 ma „Ewakuacja kamertonów” i
„Czyszczenie terminala”.

Opcjonalne `defend.checkpoints` to ściśle rosnące ułamki (0, 1). M10 ma `[0.5]`:
odejście cofa do 0 lub 50%, zachowując podłączenie. Bez pola stare misje tylko
pauzują. Powtórzone progi wysyłają ten sam klucz fali; host nie powiela aktywnego
ani ukończonego spotkania. Przerwanie nie kończy misji. Śmierć/wznowienie używa
standardowego checkpointu i resetu nieukończonego celu. Zapis nie został zmieniony.

Poza zakresem: opcjonalny przekaźnik i kaseta (pominięto radiową obietnicę
wyłączenia przekaźnika), zmiany kryjówki, fizyczny wybuch pary oraz animacja
zjazdu windą. Szyb jest grywalnym zejściem po rampie. Radio nie zatrzymuje
symulacji przy 50%; długa rozmowa korzysta z istniejącej kolejki napisów.

Pole `summary` zawiera krótki opis wyświetlany na tablicy po wyborze misji.

Odprawa, przerywnik i debrief pokazują po jednej kwestii z imieniem i ikoną mówiącego. Kliknięcie karty, „Dalej” lub spacja w widoku odsłania resztę tekstu, a po odsłonięciu przechodzi do kolejnej strony. Dłuższe kwestie są dzielone na strony. Opcja „Automatyczne przewijanie” jest domyślnie wyłączona i czeka po odsłonięciu strony przez czas zależny od długości tekstu. Ostatnia strona pozostaje widoczna. Ustawienie ograniczonego ruchu w systemie odsłania tekst od razu. „Zakończ rozmowę” zapisuje zamknięcie debriefu, także przed ostatnią kwestią.

Odprawa przed misją ma najwyżej trzy kwestie (kto mówi, gdzie idziemy, główny cel), a debrief najwyżej sześć; obie listy są dosłownym wyborem kwestii ze scenariusza w jego kolejności. Pozostała treść odprawy pada w radiu w trakcie misji, w momencie, którego dotyczy (sekcja „Radio w trakcie misji”). Pilnuje tego `missionBriefing.test.ts`: każda kwestia odprawy i radia ze scenariusza występuje dokładnie raz, w odprawie albo w radiu.

Radio pojawia się w prawym górnym obszarze HUD-u, poniżej wskaźników przy górnej krawędzi. Kolejka odtwarza jedną wstawkę naraz i znika po zakończeniu. Opcjonalne `shortText` pozwala podać krótszą wersję na potrzeby radia. Bez tego pola radio korzysta z `text`. Radio mieści tekst na maksymalnie dwóch liniach przy stałym rozmiarze pisma. Dłuższy tekst przechodzi na kolejne strony, w miarę możliwości z podziałem na zdania lub wyrazy.

Aby sprawdzić dialogi w 30 sekund, otwórz `?scene=hub&debug=1&fx=lite`, wywołaj `hub open missions` i wybierz „Maszty”. Naciśnij spację i kliknij „Dalej”, następnie włącz automatyczne przewijanie. Kliknij „Rozpocznij misję” lub otwórz `?scene=mission&mission=m01-maszty&debug=1&fx=lite`. Po wczytaniu w prawym górnym obszarze pojawi się radio `runStart`; `tp 50 0 -90` (wejście na targ) pokaże kartę `enterSection:targ`. Można je powtórzyć komendą `mission radio runStart`. Zwiń panel strojenia, jeśli zasłania radio.

## Radio w trakcie misji

Wpis `radio[]` ma `trigger`, `lines` i opcjonalne `priority`:

- `tactical` (domyślnie, gdy pola brak): ostrzeżenia i nawigacja. Grają od razu, w kolejności zgłoszeń, także w walce. Zgłoszone w trakcie karty `story` przerywają ją.
- `story`: treść fabularna i przekomarzania przeniesione z odprawy. Czekają na spokój, czyli brak aktywnego spotkania przez `tuning.mission.radioCalmDelayS` (1,5 s). Walka nie urywa już pokazanej karty, ale wstrzymuje następne. Karta przerwana ostrzeżeniem wraca na początek kolejki fabularnej i po walce gra od nowa, chyba że była już widoczna przez `radioStoryReadFraction` (0,6) swojego czasu — wtedy liczy się jako przeczytana. Jeżeli kwestia czeka dłużej niż `radioStoryMaxWaitS` (20 s), gra jedna mimo walki, a licznik rusza od zera: treść nie przepada w długim starciu i nie zalewa ekranu.

Na ekranie jest zawsze najwyżej jedna karta. Czas karty to `max(radioMinS, liczba znaków / radioCharsPerS)`, liczony od tekstu faktycznie pokazanej strony. Karta ma `data-priority` (`tactical` — bursztynowa krawędź, `story` — ciepła biel). Kolejkę bez DOM implementuje `RadioQueue` (`src/ui/missionDialogue.ts`), `MissionRadio` dokłada podział na strony i kartę. Walkę zgłasza host: scena `mission` woła `setCombat(liczba aktywnych spotkań > 0)` co krok; run sektora jej nie zgłasza, więc tam `story` gra od razu po `tactical`. `boss:phase:2|3` i `boss:defeated` czyszczą obie kolejki.

Wyzwalacze dostępne tylko w scenie liniowej (`mission`), sprawdzane z poziomem przy starcie sceny (nieznane id = błąd „Nieznany wyzwalacz radia”):

| Wyzwalacz                  | Kiedy                                                                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `enterSection:<id sekcji>` | pierwsze wejście gracza w strefę sekcji w tej sesji sceny (także sekcji startowej i sekcji punktu kontrolnego po wznowieniu) |
| `encounter:<id>:started`   | start spotkania (strefa albo posiłki celu)                                                                                   |
| `encounter:<id>:done`      | spotkanie ukończone (także komendą `encounter clear`); przy bossie po `boss:defeated` i `objective:<id>:done`                |
| `checkpoint:<id>`          | zapis punktu kontrolnego po dojściu do jego strefy (także komendą `checkpoint <id>`); punkt startowy nie zgłasza             |

Dawne `enterNode:<n>` z pola `radio` sekcji poziomu działa nadal (M03, M06). Wskazówki dla danych: kwestia `story` powinna mieścić się na jednej karcie (`shortText` do `radioPageChars` znaków), na jednym wyzwalaczu najwyżej trzy kwestie, a rzeczy potrzebne przed konkretną walką daj jako `tactical` na `encounter:<poprzednie>:done` albo `enterSection`. Podgląd stanu: `query('missionRadio')` zwraca `{ active, pending: { tactical, story } }`; `mission radio <wyzwalacz>` zgłasza wyzwalacz ręcznie, a `radio clear` czyści zaległą kolejkę (np. po przeskokach `mission stage` w testach e2e).

Rozkład treści przeniesionej z odpraw:

- **M01** (odprawa 14 → 3): łączność i Tomasz jako przewodnik — `runStart` (`story`); ładunki Miry i 4 m — `encounter:patrol-wejscie:done`; przekomarzanie o zapalnikach i ostrzeżenie Szrona o wieżyczkach i patrolach — `encounter:oslona-pierwszego:done` (cisza przed podłożeniem pierwszego ładunku); „kiedy jeszcze działały pompy” — `checkpoint:po-maszcie-1` (wejście do zalanego przejścia); wiatr od rzeki — `checkpoint:po-helixie`. Dotychczasowe radio dostało dokładniejsze momenty: przypomnienie o 4 m na `objective:mast-1:started`, kładki na `enterSection:zaplecze`, wieżyczki na krzyż na `enterSection:plac`, a kwestie o włazie na `checkpoint:ewakuacja` (wcześniej padały dopiero na włazie, 2 s przed końcem misji).
- **M03** (odprawa 8 → 3): Tomasz o nabrzeżu i drodze ucieczki — `runStart` (`story`); tarcze i drony — `encounter:patrol-nabrzeze:done`, przed placem celnym; dlaczego trzeba stać przy terminalu — `enterSection:magazyn` (`story`). „Dobry refleks” Bajta przeniesiono z wejścia na plac na `encounter:oslona-celna:done`.
- **M06** (odprawa 7 → 3): serwer i dysk Bajta — `encounter:patrol-sluza:done` (`story`); prośba Wolana — `encounter:piece:done` (`story`); pancerz i tarcza Brandta — `encounter:straz:done`, przed areną.

Debriefy skrócono do sześciu kwestii (M01 z 11, M03 z 12, M06 z 14); pominięte kwestie zostają w scenariuszach `docs/fabula/misje/`.

Misja bez pola `level` jest runem sektora z mapą i celami opisanymi w `src/data/missions`. M01 ma `level: "m01-maszty"` i używa osobnej sceny liniowej opisanej niżej. Kontrakt: ADR 0008 wraz z uzupełnieniem 2a. Rejestr `missions.ts` waliduje schemat, przypisania celów, zależności oraz typy pokojów. `generateMissionMap` zachowuje jedno przejście przez każdą warstwę stałą; nie dokłada bossa ani gwarancji elit zwykłego sektora.

## M01 — jedna mapa liniowa

Start: `?scene=mission&mission=m01-maszty`, tablica misji w kryjówce lub komenda
`mission start m01-maszty`. Scena nie tworzy `RunState` ani mapy sektora, nie ma
sklepu, odpoczynku, nagród za pokoje i ulepszeń podczas misji. Używa wspólnego
składu walki `RoomScene` przez `RoomCombatState` i jawne API hosta.

Mapa ma 320 m i siedem odcinków: śluza → targ → zalane przejście → dziedziniec
→ zaplecze rusztowań → plac → kanał. Siedem spotkań na trasie narasta od dwóch
szturmowców do grupy z dwiema wieżyczkami. Trzy dodatkowe spotkania to posiłki
wyzwalane wybuchami: `missionPatrol` po maszcie 1 i 2, cięższa `m01Assault`
(4 szturmowców, 3 strzelców) po maszcie 3. Każde ma lokalne punkty spawnu.
Strefa spotkania zaczyna się za bramą poprzedniego (pierwsze przy x=16), więc
kolejna walka nie startuje w miejscu, w którym gracz dobił poprzednią. Otwarte
place (targ, dziedziniec, plac) mają po dwie plamy ciepłego światła i bursztynowy
reflektor przy maszcie. Właz leży przy wschodnim murze (x=316), za transformatorem
na osi kanału. Audyt misji: [`docs/audits/m01-maszty.md`](../audits/m01-maszty.md).
Bramy spotkań i celów mają collider oraz widok; oba znikają przy spełnieniu warunku.

Cele: `mast-1` → `mast-2` → `helix` → `mast-3` → `exit`. `MissionObjectives`
pozostaje wspólną, czystą symulacją; opcjonalna kolejność zamyka przyszłe cele.
Pozycje pochodzą z poziomu, czasy i skutki z misji: 2,5 s podkładania, 6 s lontu,
4 m wybuchu i 60 obrażeń ze źródłem null, oryginalna fala posiłków, 2 s włazu.
HUD pokazuje bieżący cel i obracany względem kamery znacznik kierunku z dystansem.
Radio, odprawa i debrief pochodzą z istniejących danych i `missionUi.ts`.

Checkpointy: `start`, `po-maszcie-1`, `po-helixie`, `ewakuacja`. Wejście w strefę
zapisuje osobny rekord `mission` SaveStore (wersja zapisu 6): `attemptId`, `missionId`, `levelId`, `seed`, `checkpointId`, cele, ukończone spotkania, `elapsedS`, `completed`, wyposażenie, talenty, implanty (zawsze pusta lista) i `threatLevel`. Punkt zapisuje się, gdy gracz jest w jego strefie, a jego warunek `after` jest spełniony (kolejne punkty po bieżącym; sprawdzane co krok). Każdy ukończony cel jest dodatkowo
zapisywany od razu, więc pozostaje także po śmierci przed następnym punktem.
Śmierć po `tuning.level.respawnDelayS` (1,2 s) odradza w zapisanej pozycji i kierunku, z pełnymi zasobami, zeruje
częściowe interakcje i odtwarza spotkania za checkpointem. Podczas odradzania odtwarzany jest upadek kamery i zanik obrazu.
Nie trzeba naciskać E. W próbie na czas po upadku pojawia się dotychczasowy wynik. Rzeczywista utrata fokusu nadal pauzuje symulację. `tuning.level` jest w GUI.

Kryjówka czyta rekord i na tablicy oferuje „Kontynuuj misję”. Start zamraża
wyposażenie warsztatu i talenty meta; obecny metazapis nie ma slotów implantów,
więc początkowa lista implantów jest pusta, tak jak na starcie zwykłego runu.
M03 i M06 są poziomami liniowymi (`level`, opis w `levels.md`) i startują z tablicy
w scenie `mission`: M03 po ukończeniu M02, M06 po ukończeniu M05.
Zwykły run i Przejęcie zachowują przepływ.

Migracja 5→6 zachowuje meta i aktywny run bez zmian; rekord misji jest początkowo
nieobecny. Zapis ukończenia poprzedza `applyRun`, zapis meta i usunięcie rekordu.
Nieudane rozliczenie pozostawia ukończoną próbę do ponowienia. `appliedRunIds`
chroni tę samą próbę, `campaign.completed` chroni firstClear między próbami.
Pierwsze ukończenie misji liniowej daje zwykłe nagrody runu z `computeRunRewards` oraz jednorazowy bonus `firstClear`, każde kolejne ukończenie daje 25% zwykłych nagród runu, a próba nieukończona daje 0 nagród. Premie za cele dodatkowe płacą raz na zapis gry; w podsumowaniu powtórki widać „premia już odebrana”.
Wzór używa reguł `progression.rewards` i mnożnika Poziomu zagrożenia.
Scena przekazuje `roomsCleared` = 0 i `elitesCleared` = 0, więc zwykła nagroda
obejmuje premię za zwycięstwo i Dane za zabójstwa gracza. Misja zwiększa licznik
`kills` przy każdym `enemy_killed` z identyfikatorem gracza jako zabójcy. Zabójstwa
sojuszników i usunięcia wrogów bez kredytu gracza nie zwiększają licznika.
Licznik próby zostaje po odrodzeniu, zapisuje się z checkpointem i jest
wczytywany przy wznowieniu. Starszy zapis bez `kills` zaczyna od zera.
Bonus `firstClear` dla M01 to 60 NOX. Misja
liniowa nigdy nie odblokowuje kolejnego Poziomu zagrożenia. Podsumowanie prowadzi do kryjówki
z jednorazowym debriefem. Błąd zapisu jest widoczny w HUD; „Ponów zapis” i komenda
`mission retry` ponawiają zapis lub rozliczenie.

### Scena liniowa: start, ziarno i stany

- `?scene=mission&mission=<id>` (domyślnie `m01-maszty`; misja musi mieć `level`, a jej `requires` muszą być w `campaign.completed`). Wymaga `SaveStore` z obsługą rekordu misji. `seed` z URL albo `String(ctx.rng.getState())`; `attemptId` = `mission:<seed>:<czas ms>`.
- Bez `continue=1`: jeśli istnieje już rekord z `completed: true`, scena przekierowuje na `continue=1` i tylko kończy rozliczenie. Z `continue=1` rekord musi dotyczyć tej misji i poziomu, inaczej błąd. Nowa próba zaczyna od pierwszego punktu kontrolnego poziomu, wszystkie cele `pending`.
- Walidacja rekordu: znany punkt kontrolny, zestaw celów równy `level.objectiveOrder`, ukończone cele tworzą prefiks kolejności, `completed` wymaga wszystkich `done`.
- Losowość: pokój dostaje `new Rng(seed)` (bez forka), każde spotkanie własny `new Rng(seed).fork('encounter:<id>')`. Spotkanie startuje, gdy gracz jest w jego strefie, a warunek `after` (cel `done` albo spotkanie ukończone) jest spełniony; liczba żywych to `min(maxAlive fali, tuning.level.maxAlive = 12)`, punkty spawnu z poziomu. Spotkanie kończy się, gdy `WaveDirector` osiągnie `done`. Posiłki celu (`sabotage.reinforcements`) startują spotkanie z `reinforcementFor` równym kluczowi (id celu).
- Stany sceny: `loading → playing ↔ respawning`, `settling → summary` lub `error` (błąd zapisu; `mission retry` ponawia). `elapsedS` rośnie tylko w `playing`. Śmierć gracza w `playing` uruchamia `respawning` na `tuning.level.respawnDelayS`; odrodzenie niszczy aktywne spotkania, przywraca `completedEncounters` z punktu kontrolnego, teleportuje gracza (pozycja i kierunek punktu), zeruje postęp nieukończonych celów i lonty.
- Finał: sygnał `objective:exit:done` ustawia flagę, a w następnym kroku `finish()`: `completed = true`, zapis rekordu, `applyRun` z podsumowaniem (`missionId`, `missionCompleted: true`, `outcome: 'victory'`, `kills` z rekordu misji, `roomsCleared`, `elitesCleared`, `layerReached` = 0, obrażenia 0, `elapsedS`, `loadoutId`, `threatLevel`) i `attemptId` jako `runId`, zapis meta, `clearMission`.
- Komendy: `mission start`, `checkpoint <id>` (teleport i zapis), `objective done <id>`, `encounter clear`, `mission radio <wyzwalacz>`, `radio clear`, `mission retry`; `query('mission')` zwraca `{ id, level, state, checkpointId, objectives, completedEncounters, activeEncounters, openGates, elapsedS, saveError }`, a `query('missionRadio')` stan kolejki radia.

Format mapy i sprawdzenie w 30 sekund: [levels.md](levels.md).

## Misje-runy: mapa, pokoje, cele (reguły do odtworzenia)

**Schemat misji** (`missionSchema`): `id`, `number`, `title`, `summary`, `act` (1-3), `sectorId`, `level?`, `requires[]`, `layers`, `typeWeights?` (nadpisują wagi sektora), `roomPools?` (typ, zakres warstw, lista pokoi), `enemies?` (lista dozwolonych wrogów), `fixedNodes[]` (`layer`, `type`, `roomId`, `objectives[]`, `final?`, `guards?`), `objectives[]`, `interlude?`, `briefing[]`, `debrief[]`, `radio[]`, `rewards.firstClear { data, cores? }`, `splashAct?` (1-4). Walidacja: unikalne id celów, dokładnie jeden węzeł `final`, warstwy stałe unikalne i w zakresie, każdy cel przypisany do dokładnie jednego węzła, brak cykli zależności, pule bez nakładania się dla tego samego typu, osłona ma dokładnie jedno z `nearObjective` (cel tego węzła) i `position`, wróg osłony z listy `enemies`. Rejestr (`loadMission`) sprawdza, że `fixedNodes[].roomId` i pokoje z pul istnieją i mają typ zgodny z węzłem lub pulą; `requires` wskazuje znane misje.

**Mapa (`generateMissionMap`, ziarno `new Rng(seed).fork('mission-map')`):** dla każdej warstwy 1..`layers`: węzeł stały (`fixedNodes[].layer`) daje jeden węzeł o typie i `fixed {roomId, objectives, final?}`; inaczej `rng.int(nodesPerLayer.min, nodesPerLayer.max)` węzłów sektora, każdy z typem losowanym (`rng.float(0, suma)` po wagach typów w kolejności `NODE_TYPES`, tylko wagi > 0) według wag warstwy z `typeWeights` misji (albo sektora; warstwa niestała musi mieć dokładnie jeden zestaw wag). Id węzłów `L<warstwa>N<numer od 1>`. Na końcu `connectLayers` dla kolejnych par warstw z `extraEdgeChance` sektora (szczegóły w `sectorMap.md`). Kolejność losowań: dla każdej warstwy najpierw liczba węzłów, potem typy kolejnych węzłów (wszystkie warstwy), dopiero potem krawędzie. Brak bossa i brak gwarancji elit zwykłego sektora.

**Pokoje:** węzeł stały bierze `fixed.roomId`. Pozostałe: pula z `roomPools` misji pasująca do typu i warstwy (inaczej pula sektora), `rng.fork('room-layout:<nodeId>').pick` po kandydatach posortowanych po id (patrz `runScene.md`); w misji dozwolone są pokoje o id kończącym się na `Mission`. Fale pokoju: `planWaves` z sektorem zawężonym do `mission.enemies` (bez `unlockLayer`). **Osłony (`guards`):** przy wejściu do węzła stałego host tworzy `count` wrogów `enemy` na okręgu o promieniu `radiusM` wokół celu (`nearObjective`) lub `position`, w kolejnych kątach `π/2 + i·2π/count` (bez losowania).

**Przebieg w runie:** `RunManager.selectNode` zmienia cele węzła z `pending` na `active`; `completeRoom` jest odrzucane, dopóki cele węzła nie są `done`; po węźle `final` run kończy się zwycięstwem (`missionCompleted`), a `boss` bez `final` prowadzi do zwykłej nagrody; `finish('victory')` poza finałem rzuca błąd. Śmierć kończy run porażką (`missionCompleted: false`). Pokój zgłasza stan celów (`missionState`) co klatkę i przed `completeRoom`.

**Symulacja celów (`MissionObjectives`, wspólna dla misji, Szturmu i scen liniowych):** promień strefy to `tuning.mission.zoneRadiusM` (1,6 m) dla `sabotage`, `exit`, `interact`; `tuning.mission.pickupRadiusM` (1 m) dla `pickup`; `radiusM` celu dla `defend`. Gracz jest „w strefie”, gdy odległość w XZ i różnica wysokości nie przekraczają promienia. Cel jest odblokowany, gdy: (opcjonalna kolejność sceny liniowej) wszystkie wcześniejsze w kolejności są `done`; `pickup` po `spawnAfter` (pozycja = pozycja rodzica + `offset`); `exit` i `interact` po wszystkich `unlockAfter`. Reguły: `pickup` kończy się dotknięciem strefy; `sabotage`, `exit`, `interact` zwiększają postęp o `dt / holdS` tylko w strefie (postęp zostaje po wyjściu); `sabotage` po pełnym postępie uruchamia lont `fuseS`, który odlicza niezależnie od obecności i po zerze kończy cel (wybuch + fala `reinforcements`); `killBoss` kończy się wyłącznie zabiciem bossa pokoju. Sygnały radia: `runStart`, `enterNode:<warstwa>`, `objective:<id>:started` (pierwsze wejście w strefę), `objective:<id>:done`, `objective:<id>:paused`, `objective:<id>:progress:<0-100>`, `objectivesDone` (wszystkie cele misji `done`), `boss:phase:2|3`, `boss:defeated`; w scenie liniowej dodatkowo `enterSection:<id>`, `encounter:<id>:started|done` i `checkpoint:<id>` (sekcja „Radio w trakcie misji”).

Wybuch (`sabotage`): zdarzenie `explosion` w punkcie celu (+0,5 m w górę) i obrażenia `blastDamage` ze źródłem `null` (tagi `#hazard`, `#explosion`, `#friendly_fire`) dla gracza i wszystkich żywych wrogów w `blastRadiusM`. Fale `defend.waves` i `sabotage.reinforcements` to pliki `src/data/waves/<nazwa>.json`; w runie tworzą `WaveDirector` z punktami spawnu pokoju i strumieniem `ctx.rng.fork('reinforcement:<klucz>')` (klucz: id celu albo `<id>:<indeks wpisu>`); w scenie liniowej uruchamia je host jako spotkania.

**Tuning:** `tuning.mission`: `zoneRadiusM` 1,6, `pickupRadiusM` 1, `radioMinS` 3, `radioCharsPerS` 16 (tempo czytania dla radia i auto), `radioPageChars` 90, `radioCalmDelayS` 1,5, `radioStoryMaxWaitS` 20, `radioStoryReadFraction` 0,6, `dialoguePageChars` 150, `dialogueCharsPerS` 60, `dialogueAutoMinS` 2, `mastPulseHz` 0,5, `mastFusePulseHz` 2, `mastEmissionMin` 1,5, `mastEmissionMax` 4. `tuning.level`: `maxAlive` 12, `staticCellSizeM` 24, `respawnDelayS` 1,2.

**Dane misji:** `m01-maszty` (nr 1, akt 1, `level: m01-maszty`, bez `requires`, firstClear 60 NOX; wrogowie `assaulter`, `gunner`, `turret`), `m02-punkt-kontrolny` (nr 2, wymaga M01, firstClear 90 NOX; debiut `executor`), `m03-list-przewozowy` (nr 3, wymaga M02, firstClear 105 NOX, `splashAct` 1; dodatkowo `shielder`, `drone`), `m06-odlewnia` (nr 6, `level: m06-odlewnia`, wymaga M05, 180 NOX, `splashAct` 2; wrogów określają fale poziomu, w tym `sniper`, `executor` i boss `securityChief`). Wszystkie mają 7 warstw.

## M02 — uwolnienie kurierów

`m02-punkt-kontrolny` startuje z tablicy po M01 jako scena `mission`.
Cele w kolejności: `cell-1` → `cell-2` → `cell-3` (każdy `interact`, 2 s w strefie
rygla) → `executor` (`killBoss`, koniec całego spotkania `bossFor`, elita z obstawą)
→ `exit` (2 s za zachodnią bramą). Nie wymaga zmian silnika. Nadia dołącza po
drugiej celi i korzysta z istniejącego systemu sojuszników; nie ma AI pozostałych
więźniów ani trwałej śmierci Nadii. Opcjonalne cele scenariusza (rejestr skanów,
premia za pełną ewakuację) nie należą do tego wariantu misji.

Odprawa ma trzy kwestie, debrief sześć, bez przerywnika (scenariusz go nie ma).
`shortText` dostosowuje kierunek rampy, otwieranie rygli i kolejność finału do
mapy liniowej oraz pomija zachęty do nieaktywnego opcjonalnego skanera; pełne
`text` pozostaje dosłownym tekstem scenariusza.
Pozostałe kwestie odprawy i wszystkie kwestie radiowe scenariusza rozmieszczono
na starcie, sekcjach, ukończeniu spotkań, celach oraz checkpointach. Radio Nadii
po drugiej celi przekazuje trop Magazynu 9; checkpoint `ewakuacja` potwierdza
otwarcie bramy, zanim gracz dotrze do wyjścia. Test `missionBriefing.test.ts`
sprawdza dosłowność i kompletność treści. M03 wymaga odtąd M02; w tym worktree
integracja M04 i zmiana wymagania M06 pozostają osobnym zadaniem. Istniejący
przerywnik M03 opisujący uwolnienie przez „drugą ekipę” wymaga korekty redakcyjnej
przy integracji kampanii (poza dozwoloną tu zmianą samego `requires` M03).

## Warianty misji-runów (zgodność)

Poniższy opis dotyczy misji bez `level`. Zachowane dane warstw M01 nie są używane
przez scenę `mission`. Zwykły run nadal wyklucza pokoje z sufiksem `Mission`.

`MissionObjectives` jest czystą symulacją. Obecność w strefie zwiększa postęp, wyjście go zatrzymuje. Sabotaż uruchamia lont, następnie obrażenia dla wszystkich ze źródłem `null` i falę wskazaną w danych. Moduł czeka na zniszczenie masztu; właz na spełnienie zależności. Host pokoju kończy węzeł z celami dopiero po ich wykonaniu, niezależnie od żywej osłony. Finał uruchamia zwycięstwo. Nowy run resetuje cele.

Metazapis v4 dodaje kampanię; migracja v3 zachowuje dotychczasowy postęp i dopisuje pustą listę ukończeń oraz pusty debrief. Rozliczenie stosuje `appliedRunIds` i `campaign.completed`: bonus firstClear tylko raz; kolejne ukończenia misji liniowej dają 25% zwykłych nagród runu (patrz wyżej). Debrief znika po zakończeniu rozmowy i zapisie meta. Splash korzysta z kampanii; przy pustej kampanii zachowano wcześniejszy próg zwycięstw.

Nową misję dodaje się jako JSON: unikalne id, sektor, warstwy, pokoje stałe i dokładnie jeden finał, cele z zależnościami, pule oraz dialogi i nagrody. Fale posiłków są plikami `src/data/waves`, wskazywanymi przez `reinforcements`. Liczby interakcji są w danych misji, wspólne promienie stref i tempo napisów w `tuning.mission` (panel debug).

Sprawdzenie M01: `?scene=mission&mission=m01-maszty&debug=1`. Komendy `mission start m01-maszty`, `objective done <id>`, `query('mission')`; cele: `mast-1`, `mast-2`, `helix`, `mast-3`, `exit`. Aktywne spotkania: `encounter clear`. Ręcznie sprawdzić zatrzymywanie paska po odejściu, sześć sekund na ucieczkę przed wybuchem, obrażenia i radio, jasny moduł oraz właz przy murze.

M03 „List przewozowy” odblokowuje ukończenie M01 (M02 poza demem). W grze jest poziomem liniowym; warstwy stałe (3 — plac laserowy, 6 i 7 — magazyn) zostały w danych tylko dla schematu misji. Osłona bez celu może wskazywać `position` zamiast `nearObjective`; pozycje nie zmieniają warunków ukończenia walki.

`defend` ma opcjonalne `holdS` (domyślnie 0) na podłączenie dekodera oraz `durationS` samego transferu. Obie fazy postępują tylko w promieniu `radiusM`; wrogowie nie blokują transferu. Wyjście zatrzymuje, ale nie zeruje czasu. `objectiveProgress[id]` oznacza transfer, a klucz `id:connection` zachowuje ułamek podłączenia (bez zmiany formatu zapisu). `MissionObjectives.paused` opisuje bieżącą obecność poza strefą. Hook `reinforce(wave, key)` zleca hostowi uruchomienie fali z danych.

Opcjonalne `defend.waves: { atProgress: number; wave: string }[]` uruchamia posiłki dokładnie raz przy przekroczeniu progu (0 < próg ≤ 1). Radio obsługuje `objective:<id>:progress:<0-100>` (całkowity procent), `started` po podłączeniu, `paused` przy pierwszym wyjściu po podłączeniu i `done` przy końcu transferu. Progi już osiągnięte nie powtarzają się po odtworzeniu postępu. HUD rozróżnia podłączanie, procent transferu i „TRANSFER WSTRZYMANY — wróć do strefy”. Dopiero osobny cel `exit` odblokowany przez terminal kończy misję.

M03: podłączenie 2 s, transfer 90 s, promień 6 m, fale przy 25/55/85%, radio w połowie i przy 90%. Brama po przeciwnej stronie od wejścia wymaga 2 s. Pierwsze ukończenie: 105 NOX. `campaign complete <id>` jest komendą debug: oznacza ukończenie bez nagród i debriefu, zapisuje kampanię. Od wersji liniowej M03 ma `level: m03-list-przewozowy` (mapa i przebieg: `docs/systems/levels.md`, sekcja „M03”); pola `typeWeights` i `roomPools` usunięto, `layers` i `fixedNodes` zostają, bo wymaga ich schemat misji (jak w M01). Fale transferu startują jako spotkania poziomu z `reinforcementFor: terminal:<indeks>`. Sprawdzenie: `?scene=mission&mission=m03-list-przewozowy&debug=1` po ukończeniu M01 i M02 (`campaign complete m01-maszty`, `campaign complete m02-punkt-kontrolny` w `?scene=run&debug=1`), `objective done terminal`, następnie `objective done exit`.

M06 „Odlewnia” wymaga M05 i jest poziomem liniowym (`levels.md`, sekcja „M06 — Odlewnia”); wariant runowy został usunięty. Z pól runu zostały tylko te, których wymaga schemat: `layers: 7` i jeden węzeł finałowy (warstwa 7, `bossRoom`) z celami `brandt`, `server`, `exit`; `typeWeights`, `roomPools`, `enemies` i osłony węzłów zniknęły. Pozycje celów w danych misji są zastępowane przez `objectivePositions` poziomu. Pierwsze ukończenie: 180 NOX, splashAct 2. Kwestie zachowują tekst źródłowy, także odniesienia do pominiętych misji i opcjonalnych celów; odprawa ma trzy z nich, reszta pada w radiu. Radio `enterNode:3|6|7` wyzwalają odcinki poziomu (hala formowania, przedpokój, arena).

Opcjonalne `interlude: { title, lines: DialogueLine[] }` wyświetla się przed odprawą M03 i M06: przerywnik zastępuje wydarzenia misji, których nie ma w grze; usuwamy go, gdy brakująca misja powstanie.

`interact` ma `position`, `holdS` oraz `unlockAfter`, tak jak `exit`. Zwiększa postęp tylko w strefie, zachowuje go po odejściu i nie kończy pokoju, gdy pozostają inne cele. Serwer (`server`, 3 s) odblokowuje się po celu `brandt` (`killBoss`), winda (`exit`, 2 s) po serwerze. Stan używa istniejących pól zapisu. Czerwony mówca `brandt` jest dostępny także w radiu.

Host przekazuje istniejące zdarzenia `boss_phase` do `boss:phase:2` i `boss:phase:3`, a śmierć swojego bossa do `boss:defeated`. Te wyzwalacze przerywają zaległe radio, żeby komunikaty faz i ostatnie słowa odpowiadały aktualnej walce. W misji host oznacza wtedy `killBoss` jako done i wywołuje wspólny rozpad pozostałych wrogów (DamageSystem, source null), bez naliczania zabójstw gracza i bez uruchamiania ciszy po zwycięstwie. `completeRoom` pozostaje zablokowane do wykonania wszystkich celów; dopiero winda kończy finał i uruchamia zwykłe rozliczenie oraz ciszę. Zwykły run i Przejęcie zachowują dotychczasową ścieżkę.

Powyższy akapit opisuje pokój bossa w runie (`bossRoom`, `layout.bossEnemy`). W poziomie liniowym M06 boss jest wrogiem spotkania `bossFor`: fazy do radia przekazuje `MissionScene`, a `boss:defeated` i ukończenie `killBoss` następują z ukończeniem spotkania (szczegóły w `levels.md`).

Sprawdzenie M06: `?scene=mission&mission=m06-odlewnia&debug=1` po ukończeniu M05 (adres `?scene=run&mission=m06-odlewnia` przekierowuje do sceny `mission`); kroki w `levels.md`, sekcja „M06 — Odlewnia”. Cele opcjonalne i zegar dostrojenia pozostają poza zakresem; balans bossa jest niezmieniony.

M04 „Ładunek klasy K” wymaga M03 i odblokowuje M05. Ma liniowy poziom bocznic Hut,
Szrona od początku, trzy krótkie kwestie odprawy i sześć debriefu. Scenariusz nie ma
osobnego interludium. Radio to wyzwalacze startu, sekcji, interakcji i spotkań;
odkrycie K-112 z pytaniem Idy następuje po pokonaniu oddziału Egzekutora.
Pięć celów `interact` usuwa barykadę, wyłącza laser, przestawia dwie zwrotnice
i usuwa wózki. Potem `killBoss` (Egzekutor), nowy `escortPayload` i osobny `exit`.
`escortPayload` nie postępuje od obecności gracza w strefie: kończy go host dopiero
po statusie `RailPayload.arrived`. Zniszczenie wagonu kończy próbę bez nagród.
Pierwsze ukończenie daje 120 NOX. Szczegóły checkpointów i trasy:
`levels.md`, sekcja M04. Opcjonalne premie scenariusza, zmiany wystroju kryjówki
pozostają poza zakresem M04. Po dodaniu M05 przerywnik M06 opisuje kartę zdobytą przez Kuriera po rozbiciu eskorty Wirskiej.

### Sabotażyści w eskorcie M04

Pole `encounters[].saboteurs` oznacza liczbę pierwszych udanych spawnów
w każdej tasowanej turze. Patrol wyznacza jednego sabotażystę, rogatka
dwóch, a rozjazd wschodni trzech. Sabotażyści zajmują kolejno pozycje
`spawnPoints` z pliku fali po stronie wagonu, a pozostała część oddziału
losuje pozycje spotkania. Pierwsze rzeczywiste obrażenia od
sabotażysty uruchamiają taktyczny komunikat Szrona `payload:attacked`.
HUD pokazuje wytrzymałość wagonu. Po trafieniu jego obrys rozświetla się
na czerwono-bursztynowo na 0,18 s przy włączonych błyskach.

W odblokowanej M04 z `debug=1` komenda `payload ambush` ustawia wagon
przy rogatce, uruchamia jej falę i ustawia gracza z boku toru.
`payload saboteurs` wypisuje identyfikatory żywych sabotażystów i ich cele.

## M05 — Adiutant

Kolejność kampanii: M04 → M05 → M06. M05 to pościg solo po dachach i estakadach
Hut; trzy kwestie odprawy, radio na starcie, w sekcjach, spotkaniach i celach,
sześć kwestii debriefu, bez interludium. Pierwsze ukończenie: 125 NOX.
Karta jest dostępna dopiero po snajperach i eskorcie, Wirska nie jest celem walki.
Jej wypowiedzi są oznaczonymi cytatami przekazywanymi przez Bajta (bez rozszerzania
listy podpisów UI). M06 wymaga M05; jego przerywnik potwierdza zdobycie karty
przez gracza, pozostała treść M06 pozostaje bez zmian.

Nowy cel `reach`: `position`, `radiusM`, `timeLimitS` (dodatnie liczby).
Dozwolony tylko z liniowym `level`. Odlicza od pierwszego kroku po odblokowaniu,
także poza strefą; dotarcie kończy go automatycznie. Limity M05: 95/110/90 s.
Nowy odcinek rusza w kolejnym kroku, limit ma pierwszeństwo przy jednoczesnym
dotarciu i upływie czasu. Pauza gry nie zużywa czasu. HUD pokazuje pozostałe sekundy.
`MissionObjectives.remainingS` i `failed` opisują czas oraz nieudany cel;
`resetTimers()` zeruje porażkę i odliczanie nieukończonych odcinków.
Scena uruchamia istniejące `respawning` i odradza na checkpoincie z pełnym
limitem bieżącego celu. Ukończone cele zostają. Wznowienie zapisu również rozpoczyna
bieżący odcinek od pełnego limitu; nie zmieniono formatu zapisu.
`query('mission')` udostępnia `chaseRemainingS` i `failedObjective`.

Nie wdrożono opcjonalnych premii za skróty i walizkę ani nagrody warsztatowej,
zmian wystroju kryjówki czy animowanego konwoju. Śmierć używa standardowego
checkpointu misji liniowej; różni się to od runowej porażki w scenariuszu.
Mapa i sprawdzenie w 30 sekund: `levels.md`, sekcja M05.

i przerywnik M06 (obejmuje też pominiętą M05) pozostają poza zakresem tej zmiany.

M07 „Nocny dyżur” (akt II, `splashAct` 2) wymaga M06 i jest poziomem liniowym
(`levels.md`, sekcja M07): `m07-nocny-dyzur`, firstClear 100 NOX, bez
interludium. Cele: `krata` (`interact`), `kapsula` (`pickup`, `spawnAfter: krata`), `serwer`
(`defend`, 8 s) i `exit`. Odprawa ma trzy kwestie, debrief sześć; pozostałe kwestie
odprawy i radia padają na wyzwalaczach poziomu (`checkpoint:`, `enterSection:`,
`objective:`, `encounter:`), dosłownie ze scenariusza (`missionBriefing.test.ts`).
Patrole hali i magazynu meldują wykrycie grupie `przychodnia`. Przy 60% transferu serwer wymusza alarm tej samej grupy. Meldunek odblokowuje pościg i wieżyczkę. Ucieczka po serwerze nie ma limitu czasu.

Cel dodatkowy „Ciche przejście do magazynu” rozstrzyga się przy pierwszym alarmie albo podniesieniu kapsuły. Zdobyty bonus jest bezpieczny podczas transferu. Pierwsza zwycięska próba z zaliczonym bonusem daje 20 NOX; kolejne próby nie płacą go ponownie. Pierwsze zwycięstwo daje dodatkowo zwykłe 100 NOX. Identyfikator próby chroni oba składniki przed podwójną wypłatą.

W M07 checkpoint obejmuje jednocześnie cele, ukończone starcia, `raisedAlarms` i `bonusStates`. Śmierć odtwarza ten zestaw i pozycje początkowe patroli. Brak nowych pól w starym zapisie oznacza pustą listę zgłoszeń i brak przyznanej premii.
Sprawdzenie: po `campaign complete` M01–M04 i M06 otwórz
`?scene=mission&mission=m07-nocny-dyzur&debug=1`.

## M08 — Kwarantanna

Misja liniowa aktu II wymaga wyłącznie ukończonej M07 (`m07-nocny-dyzur`).
Trzy krótkie kwestie odprawy i sześć kwestii debriefu pochodzą ze scenariusza;
reszta odprawy oraz całe radio trafiają na wyzwalacze sekcji, spotkań i celów.
Scenariusz nie przewiduje osobnego interludium. FirstClear: 110 NOX.

Kolejność: `sluza-a` → `grupa-a` → `sluza-b` → `grupa-b` → `sluza-c` →
`grupa-c` → `ewakuacja` → `exit`. Każda śluza to `interact` 2 s po pokonaniu
osłony, a grupa to `reach` do wejścia do bezpiecznego szybu (promień 2,5 m,
lokalny limit 60 s). Nie ma globalnego limitu misji. Upływ czasu i śmierć
gracza przywracają checkpoint z zachowaniem ukończonych celów. Finał: `defend`
25 s w promieniu 6 m po 2 s uruchomienia; wyjście ze strefy wstrzymuje obronę.
Posiłki przy 20% i 60%; osobny `exit` 2 s odblokowany po wszystkich grupach
i odjeździe windy. Szron towarzyszy od startu.

Wariant uproszczony do istniejących systemów: dojście gracza zalicza grupę,
cywile są neutralnymi NPC bez obrażeń; brak porażki za ich śmierć, walk między
frakcjami, aerozolu, opcjonalnego czytnika i premii za brak strat oraz zmian
w wystroju kryjówki. Opis mapy i szybkie sprawdzenie: `levels.md`, sekcja M08.

## Podpowiedzi podczas misji

Opcjonalna tablica `hints` w definicji misji używa wyzwalaczy radia lub
`event:<nazwa>` z listy w `missionSchema.ts`. M01 korzysta ze startu próby,
wejścia do śluzy, dwóch pierwszych spotkań, podejścia do skrzynki masztu 1,
przegrzania broni gracza i gotowości wroga do wykończenia. Przy maszcie
instrukcja ładunku ma pierwszeństwo przed Pchnięciem. Uzbrajanie wymaga
pozostania w zasięgu przez 2,5 s, a promień wybuchu wynosi 4 m.

`MissionHints` pokazuje po jednej instrukcji w kolejności zgłoszeń. Czas
`delayS`, czas wyświetlania `timeoutS` (domyślnie 9 s) i odstęp 0,6 s między
instrukcjami biegną w symulacji. Każdy wpis `doneOn` jest alternatywnym
warunkiem zamknięcia. Licznik obejmuje działania od początku próby, także
sprzed wyzwalacza. Wykonanie czynności może więc pominąć całą instrukcję.

Panel używa etykiet sterowania samouczka i siedzi na środku, 20% wysokości
ekranu od dołu. Cele zajmują górę, a radio prawą część HUD. W ustawieniach
dostępności przełącznik „Podpowiedzi w misjach” jest domyślnie włączony.
`neoryder.settings` przechowuje przełącznik i identyfikatory pokazanych
instrukcji według misji. Konsola misji obsługuje `hints list`, `hints off`,
`hints on` i `hints reset`. Reset czyści historię bieżącej misji, a przy
włączonych instrukcjach ponownie zgłasza start.

## Krzywa aktu I

Średnia utrata HP w raporcie `npm run balance:missions` służy do porównywania
presji między misjami. Każde starcie i każda z trzech ścieżek mają równą wagę.
Liczba wrogów obejmuje wszystkie tury i posiłki na normalnym poziomie trudności.

| Misja |                 Cel presji (%) | Presja przed → po (%) | Wrogowie przed → po |
| ----- | -----------------------------: | --------------------: | ------------------: |
| M01   |                           ≤ 95 |          229,6 → 76,1 |             51 → 50 |
| M02   |                        100–115 |          63,7 → 112,7 |             22 → 30 |
| M03   |                        115–130 |         110,6 → 115,6 |             31 → 34 |
| M04   | ok. 125–140 (osobne strojenie) |         118,0 → 118,0 |             16 → 16 |
| M05   |                        135–150 |         103,8 → 144,0 |             15 → 20 |
| M06   |                        150–175 |         158,7 → 155,9 |             25 → 26 |

W M01 osłona trzeciego masztu osiąga średnio 114,0% HP, czyli 1,50× średniej
misji. Największy wzrost między kolejnymi starciami poza finałami wynosi 1,98×
(M02, od kordonu do rampy). Wyjątkiem powyżej 2,2× jest końcowy pościg M03
po ostatniej turze obrony terminala (3,0×).

## M12 — Śluza

Po „Nadajniku” Kurier wchodzi pod Taras. Okno procedur trwa 600 sekund symulacji od wejścia do komory A do ukończenia `grodz-3`. Pauza zatrzymuje zegar. HUD pokazuje minuty i sekundy, a ostatnie 30 s sygnalizuje miganiem. Wolan wywołuje progi 120, 60 i 30 s. Po wygaśnięciu okna gra usuwa próbę, wyświetla komunikat o zamknięciu grodzi i umożliwia powrót do kryjówki. Debug udostępnia `countdown status` oraz `countdown set <sekundy>` w czasie działania zegara.

Po starcie są cztery punkty kontrolne: przed komorą A, po pierwszym zaworze, przed komorą B oraz po trzecim zaworze. Zapisują stan celów, premii i pozostały czas. Pole zegara jest opcjonalne w obecnej wersji zapisu. Odcięcia skrzynek wynikają z odtworzonych celów. Strefa radiowa przy pustej obudowie uruchamia rozmowę o przeniesieniu zaworu.

Trzy zawory wymagają po 2 s interakcji w kolejności. Zamek serwisowy wymaga 3 s, potem Kurier wycofuje się do wyjścia przy wejściu do łącznika. Pierwsze ukończenie daje 105 NOX oprócz zwykłej nagrody zwycięstwa. Trzeci zawór rozlicza dodatkowe 20 NOX za terminal i 10 NOX za przejście komór A oraz B bez kontaktu z płynem. Osadnik nie uczestniczy w tej premii.

## Kamerton — finał aktu II

Po ukończeniu Śluzy gracz wgrywa skrypt w trzech skrzydłach. Interakcję trzeba przytrzymać nieprzerwanie przez 2,5 s. Potem 15-sekundowa stabilizacja działa również po odejściu. Sekunda nieprzerwanej obecności jednego wroga w promieniu 2,5 m cofa postęp o połowę. Wygaszanie wznawia się po oczyszczeniu stanowiska. Kapsuły przechodzą na zieleń, a pobliscy wrogowie (25 m) otrzymują przez 20 s mnożnik `damageTaken` ×1,5. Przerwania zapisują się w próbie, również przed następnym checkpointem.

Za Lind, dokumenty i ewakuację przysługuje 160 NOX pierwszego ukończenia. Rejestr ze sterowni przed pokonaniem Lind dodaje 25 NOX. Trzy wygaszenia bez przerwania dodają 10 NOX. Ukończenie ustawia planszę aktu III. Polecenia debug to `shutdown status`, `shutdown interrupt <id>` i `shutdown done <id>`. Polecenie `mission hala` wygasza pozostałe skrzydła i przenosi do punktu przed halą.

## M14 „Palacz”

M13 wyświetla planszę aktu III. M14 otwiera się po „Kamertonie”. Przekaźnik przy bramie wymaga 1,5 s, po czym na kładce zaczyna działać 30-sekundowy cel `defend` z promieniem 6,25 m obejmującym także schody. Przy 30% postępu pojawia się jeden dron obserwacyjny. Skanuje plac i podejmuje walkę po wykryciu gracza. Bajt odzywa się przy 66%. Rozbrojenie czujnika przed końcem czuwania daje 20 NOX.

Impuls na rozjeździe uruchamia dwie fale zasadzki. Po ich odparciu przychodzi dowódca z eskortą. Od śmierci dowódcy gracz ma 20 s na podniesienie tabletu i 10 s na zdobycie dodatkowych 10 NOX. Zegar zatrzymuje się po przejęciu. Pierwsze ukończenie daje 165 NOX. Tomasz opuszcza peron B. Symulacja ucieczki dowódcy pozostaje w backlogu.

Do sprawdzenia na scenie `?scene=mission&mission=m14-palacz&debug=1` służą `tablet status`, `tablet drop` i `tablet wipe <s>`. Ostatnia komenda ustawia czas pozostały do wyczyszczenia.

### M15 — Kamienna

Po „Palaczu” tablica otwiera obronę stacji. Obecność przy schodach przez 75 s pozwala ewakuować kamertony. Obecność przy terminalu przez 35 s pozwala Bajtowi spalić dyski. Opuszczenie którejkolwiek strefy wstrzymuje jej zegar. Ładunek w odnodze daje dodatkowe 10 NOX, a każda z dwóch skrzyń w wagonie 10 NOX. Premie zamykają się wraz z końcem odpowiedniego etapu.

Terminal Bajta pokazuje procent wytrzymałości. Przy połowie HP Bajt ostrzega przez radio. Zniszczenie terminalu ponawia etap łączności. Każda próba zaczyna się z pełnym HP terminalu i od nowa odlicza obronę. Końcowa wysokość wody pochodzi z `floodFinale.surfaceY` poziomu.

Wybicie oddziału ekstrakcyjnego lub upływ 60 s uruchamia odliczanie zastawki. Po 72 s ustają posiłki, woda odcina tunele i po czterech sekundach można opuścić stację szybem. Zapis obejmuje zalanie. Pierwsze ukończenie daje 175 NOX. Na scenie `?scene=mission&mission=m15-kamienna&debug=1` komenda `mission stage <1-4>` rozpoczyna wskazany etap, a `flood now` przyspiesza otwarcie czynnej zastawki.

## M16 — Sala monitorów

Po obronie Kamiennej Kurier eskortuje Bajta przez budynek Orbis. Na stanowisku pobieranie zajmuje 25 sekund wspólnej obecności. Przy szybie Bajt musi być w promieniu 4 m od Kuriera. Śmierć eskortowanego przywraca checkpoint. Pierwsze ukończenie daje 115 NOX. Skrytka Nadii daje 10 NOX, archiwum taśm 20, a ciche wejście do końca pobierania 35. W kryjówce na biurku pojawiają się plany i odliczanie do uruchomienia Chóru.

W scenie `?scene=mission&mission=m16-sala-monitorow&debug=1` można sprawdzić pięć etapów przez `mission stage <1-5>`, stan grup przez `alarm state` oraz eskortę przez `escort state` i `escort tp`.

Grodzie M16 mają opcjonalne `closedDuringAlso` wskazujące drugie, niezależne spotkanie. Eskorta używa pary punktów `gateExits` po zachodniej i wschodniej stronie oraz pozycji i kąta `stationScreen` dla monitora pobierania. Radio `alarm:first` reaguje na pierwszy alarm przejścia. Przy zamknięciu grodzi Bajt trafia na stronę Kuriera. Po trzech sekundach bez drogi do Kuriera i wszystkich wnęk wraca na siatkę za jego plecami. Stałe panele świetlne Sali pochodzą z `displayPanels[]`, a monitor stanowiska zapala się po rozpoczęciu transferu.

### M17 — Przerwa w dostawie

Trzy szyny można opuścić w dowolnej kolejności. Zamek puszcza po pokonaniu elity hali, także gdy jej wsparcie pozostaje przy życiu. Pierwsza szyna daje 390 s na pozostałe i zasila łuki. Skrzynka w węźle działa między pierwszą a drugą szyną (+20 s, +25 NOX). Trzecia zatrzymuje zegar i uruchamia zaciemnienie. Zapas co najmniej minuty daje +30 NOX. Śmierć przywraca ostatni zapis po szynie, wygaśnięcie czasu przywraca start bez zegara.

Zapis po każdej szynie obsługuje wszystkie sześć kolejności. Przy śmierci zegar zachowuje mniejszy z czasów checkpointu i chwili śmierci. Odpięcie kondensatorów zapisuje jednorazową premię. Wygaśnięcie cofa cele i spotkania do początku, zachowując zabójstwa i czas próby. Przy zablokowanej dźwigni HUD wskazuje obstawę. Wróg poniżej `tuning.level.killPlaneY` otrzymuje obrażenia `#hazard` bez kredytu gracza.

W maszynowni tamy za dźwignią T-3 jest ciemna tablica synoptyczna. Białe linie szyny i trzy bursztynowe wskaźniki przygasają razem z siecią.

### M18 — Strojenie

Po wyłączeniu podstacji Kurier wraca na Bulwar. Przechodzi przez targ i węzeł kablowy na plac z wozem transmisyjnym. Spotkania z polem `chorus` korzystają ze wspólnego zegara. Rozjaśnienie na pół taktu przed pulsem zapowiada atak. Metronom słychać w sektorze zsynchronizowanego spotkania lub w obecności żywego członka oddziału. Pierścienie przekaźnika pokazują takt także w oddali. Do następnego pulsu liczą się parowania ciosów i pocisków od wrogów, którzy właśnie rozpoczęli atak. Trzecie wyzwala kwestię Bajta, a piąte daje 25 NOX. Odłączenie wszystkich trzech wzmacniaczy przed wejściem na plac daje 30 NOX i zmienia okres pulsu na placu z 2,4 na 3,0 s. Liczebność kręgu, węzła i obstawy skaluje trudność kampanii. Osobne spotkanie pojmania zachowuje jednego Tymona na każdym poziomie trudności.

Tymon przy 10% zdrowia osuwa się na kolana. Kurier ma 12 s na zniszczenie odsłoniętego rdzenia przekaźnika. Po upływie okna wraca osłona, a Tymon odzyskuje 30% maksymalnego zdrowia i wznawia walkę. Zniszczenie rdzenia przerywa synchronizację. Winda kończy misję, gdy Tymon dotrze na odległość do 4 m od Kuriera. Pierwsze ukończenie daje 130 NOX.

Scena `?scene=mission&mission=m18-strojenie&debug=1` udostępnia pięć punktów kontrolnych przez `mission stage <1-5>`. Stan zegara można odczytać przez `chorus state`, odsłonić rdzeń przez `relay open` i przenieść eskortę do Kuriera przez `escort tp`.

Po powrocie na Kamienną Tymon siedzi na ławce w wagonie Miry przy stole z kubkami. Warunek `after` we wpisie `campaignGuests` w danych kryjówki włącza jego postać i dialog o kodach szybów serwisowych.

### M19 — Pion

Trzy kody Tymona otwierają drogę z Hut do Korony. Konsola przyjmuje trafienia hakerów przydzielonych do danego szybu. Przy 0 HP wyciąg staje. Przytrzymanie interakcji przy ekranie przez 2 s przywraca 50% HP. Nagroda za napęd wymaga co najmniej 75% na obu górnych przystankach. Druga premia wymaga oczyszczenia trzech balkonów przed ukończeniem celu na kratownicy. Stan premii trafia do zapisu po dojeździe.

W połowie trzeciej jazdy hamulec puszcza. Po opadnięciu o 4 m w 0,6 s i zatrzymaniu na 1,5 s platforma rusza z 60% poprzedniej prędkości. Śluza otwiera się po pokonaniu straży. Pierwsze zwycięstwo daje 150 NOX, a premie kolejne 30 i 25 NOX.

W M19 dane premii wskazują windy albo spotkanie oraz cel graniczny. Restart przejmuje interakcję. Wróg ginie po zejściu ponad 6 m poniżej własnej ostatniej podłogi. Odrzut Kuriera daje kredyt przez 3 s. Karę za upadek gracza nalicza system obrażeń z uwzględnieniem trybu god. Po przyjeździe do Korony odzywają się Ida i Bajt. Nadia mówi przy rozpoczęciu dwusekundowej interakcji ze śluzą. Po krótkim celu wyjścia podsumowanie czeka do końca radia.

### Zlecenia mieszkańców (R23)

Po ukończeniu misji wskazanej w `contract.after` rozmowa z kontaktem dodaje zlecenie do tablicy. Można je przyjąć także w późniejszych aktach. Wariant liniowy bierze geometrię mapy głównej i nakłada cele, wejście i spotkania z `src/data/sideLevels/<id>.json`. Pierwszy sukces przyznaje nagrodę, debrief i trwały ślad w kryjówce. Kampania i jej raport balansu obejmują misje główne. Taśmę Tomasza po M16 przekazuje Lena.

W przychodni alarm grupy wskazanej przez `contract.failOnAlarm.group` kończy próbę komunikatem z danych zlecenia. W Kamertonie otwarcie sali wymaga pokonania straży galerii. Pacjent musi dotrzeć z Kurierem do galerii i wyjścia. Na Kamiennej wejście na stację uruchamia trzyminutowy zegar. Świt przywraca początek trasy i pełny limit.
