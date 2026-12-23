# Run12 — Wektorium, Dom Jednego Sygnału

„Jeden głos. Jeden sygnał.” Nocny serwis Wektorium informuje o ciągłości emisji. Ze stanowiska realizatora widać prezentera za stołem, ruch kamer i trzy ściany LED. Rzeczywiste źródło obrazu można zmienić tuż za ścianą studia, przy matrycy w serwerowni.

## Plan

Północ to −Z. Obrys główny ma 36 × 38 m. Hol ma 26 × 15 m, studio 26 × 23 m. Obie sale mają sufit na wysokości 6,3 m. Wschodni pas techniczny ma szerokość 10 m i sufit na 3,9 m. Przy wejściu i wyjściu są wnęki drzwiowe.

```text
             X −18                      X +8        X +18
 Z −19     ┌─ WYJ ─[ LED ][ LED ][ LED ]─┬── [TX] ─────┐
           │              P              │ szafy  T   │
           │          ╲══ stół ══╱       │ SERWEROWNIA│
           │                             ·            │
 Z  −7     │ STUDIO 01     K             ├────────  ──┤
           │        K  O       K         ·            │
           │                             ║ pulpit R   │
           │  kufry             kufry    ║ REŻYSERKA  │
 Z  +4     ├─    ───── logo ────────   ──┼────────  ──┤
           │              recepcja       ·            │
           │ ekran                       │ MAGAZYN    │
           │ sofy      HOL         ekran │ kufry A    │
           │                             │    regały  │
 Z +19     └────────── WEJ ──────────────┴────────────┘
```

`·` oznacza przejście, `║` szybę, `K` kamerę na statywie. Litery P, O, R, T i A wskazują stanowiska ekipy. TX to matryca transmisyjna.

## Walka i personel

Od strony holu do studia prowadzą dwa portale po bokach recepcji. Zaplecze tworzy trzecią drogę przez magazyn, reżyserkę i serwerownię. Za szybą realizator ma widok na plan. Recepcja, stół prezentera, konsole, szafy i kufry mają kolizje. Dziesięć punktów posiłków rozłożono w studiu i na zapleczu. Dyrektor może wystawić osiem osób naraz. Po oczyszczeniu pokoju otwiera się śluza przy zachodnim końcu ściany LED.

| Osoba      | Stanowisko (X, Z)         | Czytelny detal stroju                                 |
| ---------- | ------------------------- | ----------------------------------------------------- |
| Prezenter  | Studio (−3; −15,8)        | Grafitowa marynarka, złoty krawat i mikrofon w klapie |
| Operator   | Studio (−8,5; −3,8)       | Bluza, ładownice i zestaw operatorski                 |
| Realizator | Reżyserka (13,2; −2)      | Niebieska koszula, interkom i przepustka              |
| Technik    | Serwerownia (15,7; −13,6) | Ochrowa kamizelka i pas narzędziowy                   |
| Asystentka | Magazyn (12,5; 13,9)      | Fartuch produkcyjny, włosy spięte w kok i przepustka  |

Pięć neutralnych encji korzysta z AI naukowca, 12 punktów ukrycia i fizyki trafień cywilów. Warianty wybiera definicja spawnu. Okablowanie zestawu słuchawkowego, mikrofon i przepustki poruszają się razem z kośćmi postaci.

## Przejęcie anteny

W serwerowni podejdź do pulpitu pod tablicą **SERWEROWNIA**, spójrz na panel **MATRYCA TX** i naciśnij klawisz wskazany przy **Hakuj** (domyślnie E). Trzy telebimy w studiu równocześnie wyświetlą „HACKED BY ISKRA — WSTAJEMY Z KOLAN”. Zielone przesunięcia linii rastra są wpisane w obraz. Ekrany w recepcji mają własny program. Przejęcie utrzymuje się do opuszczenia pokoju.

- Spacer i sprawdzenie interakcji w 30 s: `?scene=map-walk&map=run12&debug=1&seed=shots`, komenda `tp 13 -16 0 4 0`, klawisz interakcji, następnie `tp -8.5 0.9 -17 6 0`.
- Komenda `broadcast hack` z dowolnego miejsca przełącza tę samą transmisję. Ponowienie zwraca „Sygnał już przejęty”. `__neoryder.query('broadcast')` zwraca stan oraz teksturę każdego z trzech ekranów. `__neoryder.query('civilians')` podaje stany ekipy.
- Do oceny walki służy `?scene=room-test&room=run12&debug=1&seed=shots`. Sprawdź zmianę linii ostrzału przy obu wejściach do studia, obejście przez reżyserkę, ucieczkę ekipy i dojście do otwartej śluzy. W zwykłym runie Wektorium należy do pul walk i elit obu sektorów.

## Kadry do odbioru

Zrzuty z 5 XII: RTX 4070, Chromium headless shell z ANGLE D3D11, 1280 × 720, jakość `medium`, seed `shots`, ekwipunek `resonancePistolero` (pistolet nie zasłania środka kadru jak ostrze). Ocena Opusa, próg **7,5/10 dla każdego kadru**. Najgorszy widok ma 452 wywołania, poniżej budżetu 800 (ADR 0011 D8).

| Kadr           | Co sprawdzić w obrazie                                | Ocena /10 | Draw calls | Trójkąty |
| -------------- | ----------------------------------------------------- | --------: | ---------: | -------: |
| `hol`          | Logo nad recepcją, rytm podsufitki, wejścia do studia |       7,5 |        452 |  192 722 |
| `studio`       | Trzy telebimy, stół, statywy i podwieszone rampy      |         8 |        391 |  187 792 |
| `studio-iskra` | Ten sam punkt widzenia i tekst Iskry na całej ścianie |         8 |        392 |  187 794 |
| `serwerownia`  | Matryca na końcu przejścia między szafami             |         8 |        308 |  173 812 |
| `rezyserka`    | Suwaki, odsłuch i widoczność studia za szybą          |       7,5 |        445 |  192 640 |
| `magazyn`      | Kufry, regały i orientacja względem wyjść             |       7,5 |        275 |  173 024 |
| `prezenter`    | Twarz, krawat i sylwetka nad blatem                   |       7,5 |        268 |  167 034 |
| `operator`     | Zestaw operatorski przy kamerze                       |         8 |        356 |  182 532 |
| `realizator`   | Mikrofon na pałąku oraz przepustka                    |         8 |        294 |  174 952 |
| `technik`      | Kamizelka i szczegóły pasa na tle szaf                |         8 |        337 |  181 936 |
| `asystentka`   | Strój, przepustka i sylwetka w magazynie              |       7,5 |        265 |  170 828 |
| `wyjscie`      | Oznaczenie północnej śluzy na tle scenografii         |       7,5 |        248 |  153 714 |

### Runda poprawek po pierwszych zrzutach

Pierwsza runda zrzutów miała kilka kadrów poniżej progu. Poprawki:

- **Hol.** Front lady recepcji (`off_reception_desk`) nosił napis „KUROGANE ARMS” z modelu magazynu broni. Przykrywa go tablica Wektorium.
- **Serwerownia.** Nad szeregami szaf biegną koryta kabli, a przy matrycy stoją skrzynki zasilania. Zielone lampy zaplecza mają moc 30 zamiast 18. Kadr patrzy teraz wzdłuż zimnego korytarza na matrycę TX i nie zaczyna się od ściany szafy.
- **Reżyserka.** Pod tylną ścianą jest stanowisko wydawcy z krzesłem. Ściany mają panele akustyczne. Druga, mniejsza ściana monitorów stoi przy drzwiach do serwerowni.
- **Magazyn.** Powstała garderoba programu z dwoma wieszakami kostiumów, szafkami ekipy, wózkiem sprzętowym i panelem akustycznym. Ciepłe lampy mają moc 22 i wiszą niżej.
- **Studio.** Na tylnej ścianie wisi podgląd emisji, który świeci własnym obrazem. Za operatorem nie ma już czarnej plamy. Dodatkowe światło punktowe wypychało bursztynowe lampy studia z puli aktywnych świateł, dlatego go nie użyto.
- **Skrypt zrzutów.** Nie używa już flag `--single-process` ani `--in-process-gpu`, bo pod Windows kończyły się błędem `0xC0000409`. Sprzątanie katalogu tymczasowego nie przerywa skryptu, gdy Chromium jeszcze trzyma log.

Plama światła na suficie magazynu i holu pochodzi ze wspólnego efektu świecących paneli. Ten sam efekt występuje na innych mapach i nie jest błędem tej mapy. Ciepła poświata sufitu w kadrze `studio` zależy od tego, które światła selekcja utrzymała po drodze od startu. Nie świadczy to o samej mapie.

## Odtworzenie

Własne grafiki antenowe i tablice powstają w Pillow. Model ekipy jest pochodną modelu cywilnego projektu. Scenografia wykorzystuje istniejące modele NEORYDER oraz proceduralne statywy, kamery, rampy i stół.

```sh
python tools/textures/run12.py
node tools/arenas/run/_run12Crew.mjs
node tools/arenas/run/run12.mjs
python tools/screens/run12Shots.py
```

Zrzuty wymagają Chromium headless shell z Playwright i modułu Python `websocket-client`. Skrypt buduje grę, ustawia seed `shots`, zatrzymuje czas przed ustawieniem kadru i zapisuje PNG oraz `metrics.json` w `artifacts/maps/run12/`. Nazwy kadrów można przekazać jako argumenty, np. `python tools/screens/run12Shots.py studio studio-iskra`.

## Przebudowa z 22 XII 2026 (ma pierwszeństwo przed opisem powyżej)

Ocena przed: 6,5 (gołe granatowe ściany, puste studio, stół z klocków). Ocena po: **8,8**.

- **Paleta.** Motyw `vektorium`: ciepły tynk, orzech, mosiądz i fiolet weluru zamiast granatu. Materiały mapy mają przedrostek `tv_`.
- **Hol.** W osi wejścia stoi wieża szesnastu odbiorników (`tv_screen_tower`) z programem stacji, dalej poczekalnia, bar, gabloty nagród i plakaty czterech programów.
- **Studio.** Krąg planu, łukowy stół, pierścień lamp Ø 7,2 m, żuraw kamerowy, zielony horyzont pogody, reflektory, kurtyny i plan „Wieczoru z prezesem” z makietą panoramy.
- **Trybuna widowni** (−10,5…0,5; −0,6…3,75) ma cztery stopnie do 1,8 m i dwa podejścia. Daje linię ognia na cały plan i osłonę od tyłu.
- Punkty A i B, dwa spawny, cztery kryjówki i beczka zmieniły miejsce. Reszta układu, role i przejęcie anteny bez zmian.

Modele: `node tools/arenas/run/_run12Models.mjs`. Plakaty i kadry programów: `python tools/textures/run12.py`.

### Mechanizmy

| Id              | Wyzwalacz                                    | Skutek                                                                 |
| --------------- | -------------------------------------------- | ---------------------------------------------------------------------- |
| `studio-lights` | rozdzielnica w reżyserce (11,4; 1,35; −6,8)  | gasi lampy studia i ogłusza wrogów na planie; ponowne użycie je zapala |
| `guest-bar`     | konsola przy planie talk-show (−14,2; −10,3) | jednorazowy zapas zdrowia i energii                                    |

### Słabe miejsca

Reżyserka ma od 23 XII drugą ścianę podglądu i wygłuszenie, magazyn plakaty programów; nadal są skromniejsze od studia. Nad lampami studia widać jaśniejszą plamę na suficie.

### Dogrywka 2 (23 XII 2026)

- Serwerownia: panele techniczne zamiast tynku, neutralne światło, zieleń tylko w akcentach.
- Magazyn dekoracji: regały, wózek z monitorem, reflektor, kufry, rusztowanie, lamperia i pola odkładcze.
- Trybuna: dwa rzędy siedzisk, środkowy stopień jest przejściem i spocznikiem bocznych ramp. Wcześniej gracz stojący na oparciach był poza trasą wrogów. Nawigacja łączy powierzchnie tylko na końcach ramp, więc nie wolno zastępować spocznika jedną długą rampą.
