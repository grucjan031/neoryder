# run33 — Muzeum Dobrej Pamięci

Kurogane sfinansowało muzeum i napisało do niego historię: miła, uprzejma i nieprawdziwa. Tabliczki kłamią z uśmiechem, przewodnik audio mówi prawdę przez pomyłkę. Rezonanci są tu postacią z bajki, więc mało kto w nich wierzy. Za ścianą, w magazynie, stoi pusta gablota „Eksponat 0: rezonant, status: poszukiwany”.

Generator: `tools/arenas/run/run33.mjs`, układ `_run33Muzeum.mjs`, zestaw `_placeKit.mjs`. Pogoda i motyw `museumNight` (noc po zamknięciu). Zasada światła: spokojne tło, ciepłe snopy na eksponatach, odbicia w lastryku. Każda sala ma własną ścianę, posadzkę i sylwetkę.

## Układ (X na wschód, Z na południe), 60 × 52 m, dwa poziomy

| Miejsce                | Rzut                       | Treść i eksponat do zapamiętania                                                       |
| ---------------------- | -------------------------- | -------------------------------------------------------------------------------------- |
| Kasa i szatnia         | x −12…8, z 15,5…26         | bramki, kasa, szatnia, na osi widok na żurawia; w posadzce kolorowe ścieżki zwiedzania |
| Atrium                 | x −15,5…15,5, z ±15,5      | szkielet **Żurawia portowego** pod szklaną kopułą, rampa-oś czasu wokół gniazda z boją |
| Dzielnice Dolne        | x −30…−15,5, z −4…15,5     | **tramwaj linii 4** wychodzący ze ściany, zalana makieta 1:200 z kursującym promem     |
| Burza w szklance       | x −30…−15,5, z −15,5…−4    | **szklanka herbaty z burzą**, 5,5 m, cukier w kostkach i cytryna jako osłony           |
| Życie codzienne        | x 15,5…30, z 0…15,5        | **tron domowy**, ołtarz skarpet, rydwan kupiecki, rytuał wieczorny                     |
| Galeria robotów        | x 15,5…30, z −15,5…0       | **BASIA-1**, robot kuchenny z ruchomą chochlą, stado odkurzaczy, balkon                |
| Rampa dostaw           | x −30…−10, z −26…−15,5     | ciężarówka „Transport Pamięci”, głowa Prezesa bez uśmiechu, wyjście na północ (x −20)  |
| Pracownia              | x −10…3, z −26…−15,5       | stanowiska retuszu historii, pulpit ochrony                                            |
| Magazyn                | x 3…30, z −26…−15,5        | regały, siatka laserowa, **Eksponat 0**                                                |
| Sklep                  | x 8…22, z 15,5…26          | kula śnieżna, pluszowe żurawie, schody do Gabinetu Bajek                               |
| Niebo sprzed smogu     | x −30…−15,5, z −4…15,5, ↑  | **planetarium**: planety krążą nad fotelami, gwiazdozbiory czajnika i skarpety         |
| Ogród ostatnich roślin | x 15,5…30, z 0…15,5, ↑     | **ostatni mlecz** pod kloszem i czterema kamerami, chwasty z etykietami, szklany dach  |
| Gabinet Bajek          | x −12…8, z 15,5…26, ↑      | **książka-rozkładanka o Rezonancie**, teatr cieni, płanetnik                           |
| Wystawa w montażu      | x −10…19,5, z −26…−15,5, ↑ | dłoń Prezesa, taśma w miejscach brakujących części, ścianki działowe                   |

↑ oznacza piętro na y 4,5. Poziomy łączą: rampa w atrium, schody w sklepie, burzy i na rampie dostaw. Górny pierścień ma cztery mostki, a sale piętra łączą się też między sobą, więc oba poziomy są pętlami.

Trasa: kasa → atrium → sale parteru albo rampą na piętro → wystawa w montażu → schody na rampę dostaw → wyjście.

## Mechanizmy

- **Alarm** (dwie rozdzielnie w atrium): z posadzki wyjeżdżają na 14 s cztery gabloty pancerne i dają osłonę.
- **Zamieszaj burzę** (dwa przyciski): prąd wokół szklanki przez 4 s.
- **Nakarm Żurawia** (dźwignia albo strzał w cel): kontener spada na dziedziniec i zostaje jako osłona.
- **Seans** (dwa przyciski w planetarium): gaśnie światło, wrogowie w sali są ogłuszeni.
- **Lasery magazynu**: bramka przed Eksponatem 0, 5 s pracy i 1,4 s przerwy; wyłącza je pulpit ochrony w pracowni. Tną też ochronę, więc stojąc przy Eksponacie 0 można ją w nie wciągnąć.
- **Eksponat 0** (zdrowie i energia), **tron** (zdrowie), **kula śnieżna** (energia).

W ruchu są też: kołyszący się żuraw, chochla BASI-1, łyżka w szklance, odkurzacze, planety, prom, suwnica, lampa teatru cieni. Do tego trzy beczki wybuchowe.

## Przewodnik audio

Element `voiceScreen` z `speaker: 'guide'` wita gościa i komentuje walkę: 45 kwestii w `src/data/ui/museumGuide.pl.json` (i po angielsku). Reaguje na falę, zabójstwo, trafienie w głowę, ranę, mało zdrowia, odbicie, moc, mechanizm, koniec walki i śmierć gracza.

## Easter eggi

Krąg Echa jest jednym eksponatem: „Przedmiot nieznany, brąz, siedem kresek. Prawdopodobnie podstawka pod garnek. Darczyńca prosił, żeby nie pytać”. Do tego: neon „Tu nic nie ma” nad zapleczem; fotografia retuszowana do „Wersji 9 (ostatecznej)”; szkic „Miejsce na prawdę” na ścianie wystawy; „Uśmiech dostarczymy osobno”; oryginalna kałuża, dolewana codziennie o 7:00; skrzynie „Projekt R, kuratorowi ani słowa”.

## Modele, tekstury, silnik

121 modeli `run33_*` (`tools/blender/sets/run33_muzeum.py`, `run33_sale.py`, `run33_zaplecze.py`), 13 MB. 85 obrazów: `tools/textures/run33.py` rysuje powierzchnie, plansze, tabliczki, neony i ekrany, a 24 obrazy wystawowe powstały w lokalnym ComfyUI (SDXL, opisy w `run33Paintings.py`).

Sufity parteru: kasetony z rozetą (kasa), spód wody (Dzielnice), drewniane lamele (Życie codzienne), ruszt z wyjętymi płytami (pracownia), beton z belkami (magazyn). Sufity, dywan, klasy, ślady, liście i grządki rysuje `tools/textures/mapTouches.py`. Linki balustrad mają materiał `run33_linka` bez tuszu, bo kontur sklejał je z daleka w czarny pas. Rzeźby Prezesa i manekiny są z `run33_marmur` (przygaszona kość z żyłami), który nie prześwietla się pod reflektorem.

Zmiany w silniku: `voiceScreen.speaker`, `spinner.blockerTurns` (bryła pocisków obraca się z modelem; opis w `docs/api.md`), a `collisionAudit` uwzględnia `yaw` elementu `spinner`.

Posadzka atrium to dwie płyty. Przy jednej kwadratowej gracz stojący nieruchomo w punkcie (12, 12), dokładnie na przekątnej, wypadał z mapy.

## Weryfikacja (25 grudnia 2026)

- `map:qa`: 0 błędów, 0 ostrzeżeń.
- `playerProbe --advanced`: 4142 komórki chodem, najwyżej 8,46 m, bez upadków, wyjść poza obrys i pułapek. Jeden punkt bez trasy wroga: szczelina przy ścianie rampy (−29,5; −23).
- `collisionAudit`: 0 przestrzałów, 0 wejść w model. Strzały zatrzymane w powietrzu najwyżej 0,28 m (łódź, lampa teatru cieni, słońce planetarium, klosz mlecza). Niewidzialne ściany: głowa Prezesa 0,83 m, fotele planetarium 0,80 m, dłoń na rampie 0,67 m, reszta do ok. 0,6 m.
- Testy: 37 plików, 1007 testów (nawigacja, audyt i QA map, pociski, wieżyczki, minimapa, tłumaczenia, materiały, pogoda, motywy, głos, szyny, mechanizmy, pokoje). `tsc` i ESLint bez uwag.
- Żywa gra: osiem mechanizmów klawiszem E, drugie przełączniki osobno na świeżym pokoju, 0 błędów strony. Pościg fali sprawdzony w ośmiu miejscach na obu poziomach: obaj wrogowie podchodzą na mniej niż 6 m po 2–20 s; w magazynie jeden z dwóch zginął w siatce laserowej (x 26), a drugi trafił na przerwę i doszedł.
- Czas klatki (1920 × 1080, bez limitu, średnia z trzech przebiegów na zmianę): 6,15 ms i 620 wywołań; run28 6,27, run29 6,03, run30 6,69, run31 5,84 ms. W walce p50 10,2 ms i p99 19,3 ms (run28–30: 10,2–12,2 i 20,7–22,2).
- Zrzuty: każde pomieszczenie obejrzane, pięć rund z poprawkami i przegląd końcowy 30 kadrów. Arkusze: `artifacts/maps/run33/`.

## Ocena

8,6/10: bezsensy 1,8; detal 1,7; nastrój 1,7; czytelność 1,7; charakter 1,7.

Poprawione po odbiorze: jadalnia, dywan pod punktem B, klasy i rower w Życiu codziennym; grządki, kwiaty, krasnale i liście w Ogrodzie; różne sufity parteru; ciepłe światło w końcu magazynu; dziesięć nowych obrazów w miejsce powtórzeń; 77 miejsc, w których dwie powierzchnie leżały w jednej płaszczyźnie (ościeża drzwi, kopuła, rampa, podia).

Znane słabe miejsca: obrazy „taniec nad powodzią”, „drzeworyt z bajką”, zdjęcia załogi i trasa zwiedzania wiszą w dwóch lub trzech salach. Nie sprawdzono ręcznej rozgrywki, dźwięku na słuch, strzału w cel kontenera ani innego komputera.
