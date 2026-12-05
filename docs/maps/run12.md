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

| Osoba | Stanowisko (X, Z) | Czytelny detal stroju |
| --- | --- | --- |
| Prezenter | Studio (−3; −15,8) | Grafitowa marynarka, złoty krawat i mikrofon w klapie |
| Operator | Studio (−8,5; −3,8) | Bluza, ładownice i zestaw operatorski |
| Realizator | Reżyserka (13,2; −2) | Niebieska koszula, interkom i przepustka |
| Technik | Serwerownia (15,7; −13,6) | Ochrowa kamizelka i pas narzędziowy |
| Asystentka | Magazyn (12,5; 13,9) | Fartuch produkcyjny, włosy spięte w kok i przepustka |

Pięć neutralnych encji korzysta z AI naukowca, 12 punktów ukrycia i fizyki trafień cywilów. Warianty wybiera definicja spawnu. Okablowanie zestawu słuchawkowego, mikrofon i przepustki poruszają się razem z kośćmi postaci.

## Przejęcie anteny

W serwerowni podejdź do pulpitu pod tablicą **SERWEROWNIA**, spójrz na panel **MATRYCA TX** i naciśnij klawisz wskazany przy **Hakuj** (domyślnie E). Trzy telebimy w studiu równocześnie wyświetlą „HACKED BY ISKRA — WSTAJEMY Z KOLAN”. Zielone przesunięcia linii rastra są wpisane w obraz. Ekrany w recepcji mają własny program. Przejęcie utrzymuje się do opuszczenia pokoju.

- Spacer i sprawdzenie interakcji w 30 s: `?scene=map-walk&map=run12&debug=1&seed=shots`, komenda `tp 13 -16 0 4 0`, klawisz interakcji, następnie `tp -8.5 0.9 -17 6 0`.
- Komenda `broadcast hack` z dowolnego miejsca przełącza tę samą transmisję. Ponowienie zwraca „Sygnał już przejęty”. `__neoryder.query('broadcast')` zwraca stan oraz teksturę każdego z trzech ekranów. `__neoryder.query('civilians')` podaje stany ekipy.
- Do oceny walki służy `?scene=room-test&room=run12&debug=1&seed=shots`. Sprawdź zmianę linii ostrzału przy obu wejściach do studia, obejście przez reżyserkę, ucieczkę ekipy i dojście do otwartej śluzy. W zwykłym runie Wektorium należy do pul walk i elit obu sektorów.

## Kadry do odbioru

**Ocena wizualna czeka na zrzuty z gry.** W tym sandboxie Chromium headless shell z D3D11 i SwiftShader zakończył proces przy pierwszym kadrze. Log obu prób wskazuje `FATAL:mojo/public/cpp/platform/platform_channel.cc:112` i odmowę dostępu `0x5`. Próg odbioru wynosi **7,5/10 dla każdego kadru**. Liczba wywołań rysowania i trójkątów wymaga rzeczywistej klatki WebGL.

| Kadr | Co sprawdzić w obrazie | Ocena /10 | Draw calls | Trójkąty |
| --- | --- | ---: | ---: | ---: |
| `hol` | Logo nad recepcją, rytm podsufitki, wejścia do studia | — | — | — |
| `studio` | Trzy telebimy, stół, statywy i podwieszone rampy | — | — | — |
| `studio-iskra` | Ten sam punkt widzenia i tekst Iskry na całej ścianie | — | — | — |
| `serwerownia` | Matryca na końcu przejścia między szafami | — | — | — |
| `rezyserka` | Suwaki, odsłuch i widoczność studia za szybą | — | — | — |
| `magazyn` | Kufry, regały i orientacja względem wyjść | — | — | — |
| `prezenter` | Twarz, krawat i sylwetka nad blatem | — | — | — |
| `operator` | Zestaw operatorski przy kamerze | — | — | — |
| `realizator` | Mikrofon na pałąku oraz przepustka | — | — | — |
| `technik` | Kamizelka i szczegóły pasa na tle szaf | — | — | — |
| `asystentka` | Strój, przepustka i sylwetka w magazynie | — | — | — |
| `wyjscie` | Oznaczenie północnej śluzy na tle scenografii | — | — | — |

## Odtworzenie

Własne grafiki antenowe i tablice powstają w Pillow. Model ekipy jest pochodną modelu cywilnego projektu. Scenografia wykorzystuje istniejące modele NEORYDER oraz proceduralne statywy, kamery, rampy i stół.

```sh
python tools/textures/run12.py
node tools/arenas/run/_run12Crew.mjs
node tools/arenas/run/run12.mjs
python tools/screens/run12Shots.py
```

Zrzuty wymagają Chromium headless shell z Playwright i modułu Python `websocket-client`. Skrypt buduje grę, ustawia seed `shots`, zatrzymuje czas przed ustawieniem kadru i zapisuje PNG oraz `metrics.json` w `artifacts/maps/run12/`. Nazwy kadrów można przekazać jako argumenty, np. `python tools/screens/run12Shots.py studio studio-iskra`.

