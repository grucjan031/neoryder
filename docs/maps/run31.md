# run31 — Centrum danych „Wieszcz”

Kurogane Arms zbudowało model, który wie wszystko: zna tętno, rozmiar buta i ulubioną zupę każdego, kto wejdzie. Zarząd od 212 wersji pyta go o jedno, jak stworzyć rezonanta. „Najpierw proszę przestać go szukać. Potem proszę przeprosić”. Ludzie, którzy go obsługują, oceniają go po cztery sekundy na odpowiedź i coraz częściej mówią jego zdaniami. Wieszcz jest uprzejmy, komentuje walkę i układa ochronie trasę.

Generator: `tools/arenas/run/run31.mjs`, układ `_run31Wieszcz.mjs`, zestaw `_placeKit.mjs`. Pogoda i motyw `modelRain` (mżawka, hemi 3,5, szum hali). Barwy: kość słoniowa i szałwia ścian technicznych, śliwka i ochra pokoi dla ludzi, fiolet rdzenia; każdy kwartał szaf ma własne światło.

## Układ (X na wschód, Z na południe), 56 × 50 m, trzy poziomy

| Miejsce                       | Rzut                    | Treść                                                                                                 |
| ----------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------- |
| Bramka                        | x −8…8, z 16…24         | recepcja, dwie bramki „Dzień dobry, osobo nr 14”, automat „Zapytaj Wieszcza”, plan „Jesteś tu. Wiem.” |
| Hala Wieszcza                 | x −16…16, z −14…16      | rdzeń w studni, cztery kwartały szaf, dwa biegi na galerię, dach 8–11,6 m                             |
| Dział Ocen                    | x −28…−16, z 2…16       | stanowiska oceniania odpowiedzi, tablica normy 3999 / 4000, wykładzina w litery                       |
| Serwis                        | x −28…−16, z −14…2      | szafa na stole operacyjnym, części, niszczarka wspomnień, schody do kablowni                          |
| Kąpiel olejowa                | x 16…28, z 0…16         | serwery zanurzone w oleju, wymienniki, wysokość 7,6 m z pomostem, schody w dół i w górę               |
| Zasilanie                     | x 16…28, z −14…0        | baterie, rozdzielnie, transformator, szynoprzewody                                                    |
| Galeria i pomost              | y 4                     | obejście hali i kładka do rdzenia na wysokości ekranów                                                |
| Sterownia                     | x −8…8, z 16…24, y 4    | ściana ekranów, pulpity, okno na rdzeń, tablica „Jak zrobić rezonanta?”                               |
| Taśmoteka                     | x −28…−16, z 2…16, y 4  | regały taśm, czytnik szpulowy, za przesuwnym regałem Zbiór R                                          |
| Pokój socjalny                | x −28…−16, z −14…2, y 4 | kawa, lodówka, bilard, automat do gry                                                                 |
| Taras wież chłodu             | x 16…28, z −14…0, y 4   | wieże chłodnicze, hologram oczu Wieszcza, schody na podwórze                                          |
| Studnia, kablownia, pompownia | y −4,4                  | stopa rdzenia w fioletowym chłodziwie; wiązki i baterie; pompy i wymienniki                           |
| Podwórze agregatów            | x −28…28, z −26…−14     | agregaty, paliwo, wózek, wyjście na północy (x −10)                                                   |

Kwartały szaf to części mowy: 1 Rzeczowniki (alejka z daszkiem), 2 Czasowniki (ostrza i pamięć), 3 Przymiotniki (dyski z robotem na szynie), 4 Wykrzykniki (w remoncie). Dzięki temu alejki różnią się sylwetką, barwą i osłonami.

Poziomy łączą: dwa biegi w hali, schody serwis–kablownia, chłodnia–pompownia, chłodnia–pomost i podwórze–taras. Kablownia i pompownia spotykają się w studni, więc każdy poziom jest pętlą.

## Wieszcz

Rdzeń ma 15 m od dna basenu do korzeni pod dachem: szklana kolumna tokenów, wachlarze płytek, cztery ekrany, tuby i cztery obracające się pierścienie słów. Model mówi na trzynastu ekranach w całym budynku to samo zdanie, wypisywane tokenami. Reaguje na falę, zabójstwo, trafienie w głowę, ranę, mało zdrowia, odbicie, moc, mechanizm, koniec walki i śmierć gracza. Kwestie: `src/data/ui/modelVoice.pl.json` i wersja angielska.

## Easter eggi

Pracownikiem miesiąca po raz 41. z rzędu jest Wieszcz, drugie miejsce: Halina z Działu Ocen; „Lodówka mówi: Marku, nie. To już trzeci jogurt”; „Temat: deszcz (od 41 godzin)”; karteczki „nie ucz go przysłów! zaczął je poprawiać” i „on wie, że idziesz na urlop”; skrzynie „Ostrożnie, świeże myśli”; szafa „Nie włączać. Śpi. Albo udaje”. Zbiór R to 14 taśm i jedno puste miejsce; w spisie treści jednym ze źródeł jest karta dań z zupą dnia „Krąg Echa”.

## Mechanizmy

- **Zawory w alejkach** (dwa na wschodniej ścianie hali): ciekły azot zalewa na 5 s kwartały 1 i 2.
- **Pytanie bez odpowiedzi** (przycisk na galerii albo wyłącznik w studni): Wieszcz milknie, światło hali gaśnie, wrogowie są ogłuszeni, w studni płynie prąd.
- **Szafa na dźwigu** (dźwignie na galerii i na dole): spada na kwartał 4.
- **Regał taśm**: odsłania Zbiór R i zapas.
- **Automat „Zapytaj Wieszcza”**: energia i odpowiedź.

Do tego trzy beczki wybuchowe (podwórze, pompownia, serwis), pulsujące pole elektryczne w kablowni i robot dyskowy na szynie.

## Modele, tekstury, silnik

76 modeli `run31_*` (`tools/blender/sets/run31_wieszcz.py`, `run31_zaplecze.py`), 6,3 MB. 29 tekstur rysowanych skryptem `tools/textures/run31.py`: 8 powierzchni, 6 plakatów, 9 neonów, 4 atlasy ekranów, atlas naklejek i hologram. Bez obrazów generowanych.

Nowe elementy scenografii (opis w `docs/api.md` i `docs/systems/rooms.md`): `voiceScreen` (ekran z głosem modelu) i `shuttle` (bryła jeżdżąca po szynie, zatrzymuje pociski w bieżącym położeniu). Pierścienie to `spinner` z `blocksBullets`. `collisionAudit` widzi teraz `spinner`, `shuttle` i `voiceScreen`; wcześniej kule zatrzymane na ruchomych elementach liczył jako trafione w powietrzu. `bakeDecorShapes` uwzględnia modele z `setPieces`, a rdzeń, basen i pierścienie mają dokładne siatki (`FINE_GRIDS`).

@@WERYFIKACJA@@
