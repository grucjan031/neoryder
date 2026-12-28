# Splasharty NEORYDER

57 ilustracji na ekrany ładowania w komiksowym stylu gry: gruby czarny kontur, płaski cień, raster i kreskowanie.
Od 28 XII 2026 zastępują wcześniejsze malarskie wersje.

## Jak powstają

1. `tools/splash/prompts.py` zawiera wspólny styl, paletę, wygląd postaci i opis sceny każdego obrazu oraz listę zrzutów z gry, które służą za wzór.
2. `tools/splash/generate.sh` zleca obrazy Codexowi. Generator oddaje 1672×941 px.
3. `tools/splash/import.py <katalog z PNG>` przycina do 16:9 i zapisuje tu WebP 1920×1080 (jakość 88).
4. `tools/splash/optimize.py` robi wersje do gry w `public/assets/splash/`: 1600 px, najwyżej 300 KB.

## Zasady obrazu

Otoczenie ciemne i chłodne. Neony tylko: bursztyn #ffae1a, zieleń #6dff4a, fiolet #8a5cff, błękit #3d7bff, ciepła biel #fff1d6.
Czerwień #e0262b należy do wrogów i ich technologii (także do zdobycznego munduru na 39 i hełmu na 42), cyan #00e5ff do Kuriera
i jego ostrza, magenta #ff2bd6 do prawdziwego Rezonansu. Twarzy Kuriera nie widać. Bez czytelnego tekstu, logotypów, krwi i nawiązań do franczyz.
Dolna piąta część jest ciemniejsza, bo leży na niej porada i pasek ładowania.

## Pliki

| Plik                                   | Tytuł w grze          | Powiązanie                                      |
| -------------------------------------- | --------------------- | ----------------------------------------------- |
| `splash-01-neo-ryd.webp`               | Neo-Ryd               | 1, 19, 20                                       |
| `splash-02-niecka.webp`                | Niecka                | 1, 14, 17                                       |
| `splash-03-kamienna.webp`              | Kamienna              | 15                                              |
| `splash-04-rampa.webp`                 | Rampa                 | Prolog                                          |
| `splash-05-maszty.webp`                | Maszty                | 1                                               |
| `splash-06-odlewnia.webp`              | Odlewnia              | 6                                               |
| `splash-07-ladunek.webp`               | Ładunek               | 3, 4                                            |
| `splash-08-bulwar.webp`                | Bulwar                | 7, 9, 18                                        |
| `splash-09-kwarantanna.webp`           | Kwarantanna           | 8                                               |
| `splash-10-zaklad-kalibracji.webp`     | Zakład Kalibracji     | 13                                              |
| `splash-11-nadajnik.webp`              | Nadajnik              | 11                                              |
| `splash-12-sala-monitorow.webp`        | Sala Monitorów        | 16                                              |
| `splash-13-zaciemnienie.webp`          | Zaciemnienie          | 17                                              |
| `splash-14-chor.webp`                  | Chór                  | 18                                              |
| `splash-15-pion.webp`                  | Pion                  | 19                                              |
| `splash-16-szczyt-masztu.webp`         | Szczyt Masztu         | 20                                              |
| `splash-17-epilog.webp`                | Kryjówka              | Epilog po 20                                    |
| `splash-18-neoryder.webp`              | Neoryder              | uniwersum — Kurier, rampy Neo-Rydu              |
| `splash-19-winda-towarowa.webp`        | Winda towarowa        | uniwersum — transport między poziomami Neo-Rydu |
| `splash-20-przepompownia.webp`         | Przepompownia         | uniwersum — Niecka, stara przepompownia         |
| `splash-21-port-hut.webp`              | Port w Hutach         | uniwersum — port w Hutach                       |
| `splash-22-ogrody-tarasu.webp`         | Ogrody Tarasu         | uniwersum — Taras, Helixa Dynamics              |
| `splash-23-ladowiska-korony.webp`      | Lądowiska Korony      | uniwersum — lądowiska Korony                    |
| `splash-24-bloki-bulwaru.webp`         | Bloki Bulwaru         | uniwersum — mieszkania Bulwaru                  |
| `splash-25-budka-z-makaronem.webp`     | Budka z makaronem     | uniwersum — budka na Bulwarze                   |
| `splash-26-warsztat-miry.webp`         | Warsztat Miry         | uniwersum — Mira, Kamienna                      |
| `splash-27-kacik-bajta.webp`           | Kącik Bajta           | uniwersum — Bajt, Kamienna                      |
| `splash-28-poligon.webp`               | Poligon               | uniwersum — poligon Kamiennej                   |
| `splash-29-patrol-dronow.webp`         | Patrol dronów         | uniwersum — Niecka, patrole Koalicji            |
| `splash-30-sciana-tarcz.webp`          | Ściana tarcz          | uniwersum — Kurogane, tunele dołu miasta        |
| `splash-31-pojedynek.webp`             | Pojedynek             | uniwersum — Kurier, dachy Neo-Rydu              |
| `splash-32-rezonans.webp`              | Rezonans              | uniwersum — Kurier, zaułki Neo-Rydu             |
| `splash-33-fabryka-akordu.webp`        | Fabryka Akordu        | uniwersum — Akord, Helixa Dynamics              |
| `splash-34-zalany-tunel.webp`          | Zalany tunel          | uniwersum — zalane metro Niecki                 |
| `splash-35-gabinet-w-koronie.webp`     | Gabinet w Koronie     | uniwersum — Korona, Orbis Grid                  |
| `splash-36-zlomowisko.webp`            | Złomowisko            | uniwersum — złomowisko Niecki                   |
| `splash-37-sciana-zaginionych.webp`    | Ściana zaginionych    | uniwersum — Iskra, Kamienna                     |
| `splash-38-skok-po-dachach.webp`       | Skok po dachach       | uniwersum — dachy Niecki, trasy kurierskie      |
| `splash-39-pralnia.webp`               | Pralnia               | uniwersum — pralnia w Niecce                    |
| `splash-40-nielegalna-klinika.webp`    | Nielegalna klinika    | uniwersum — podziemna klinika Niecki            |
| `splash-41-kolejka-do-przychodni.webp` | Kolejka do przychodni | uniwersum — przychodnia Helixa Dynamics         |
| `splash-42-dzieci-w-zaulku.webp`       | Dzieci w zaułku       | uniwersum — zaułki Niecki                       |
| `splash-43-tama.webp`                  | Tama                  | uniwersum — tama Niecki                         |
| `splash-44-podstacja.webp`             | Podstacja             | uniwersum — energetyka Niecki                   |
| `splash-45-dworzec.webp`               | Dworzec               | uniwersum — dworzec dolnego miasta              |
| `splash-46-akordowiec.webp`            | Akordowiec            | uniwersum — Akord, korporacyjny żołnierz        |
| `splash-47-rozstrojony.webp`           | Rozstrojony           | uniwersum — blok mieszkalny Niecki              |
| `splash-48-pokoj-przesluchan.webp`     | Pokój przesłuchań     | uniwersum — korporacyjny ośrodek przesłuchań    |
| `splash-49-magazyn-chlodniczy.webp`    | Magazyn chłodniczy    | uniwersum — magazyn korporacyjny                |
| `splash-50-radio-iskry.webp`           | Radio Iskry           | uniwersum — kryjówka Iskry                      |
| `splash-51-pionowy-cmentarz.webp`      | Pionowy cmentarz      | uniwersum — pionowy cmentarz Neo-Rydu           |
| `splash-52-burza-nad-masztem.webp`     | Burza nad Masztem     | uniwersum — Maszt, Neo-Ryd                      |
| `splash-53-snajper.webp`               | Snajper               | uniwersum — Kurogane, dachy Neo-Rydu            |
| `splash-54-kolej-nadziemna.webp`       | Kolej nadziemna       | uniwersum — kolej Neo-Rydu                      |
| `splash-55-rezonantka.webp`            | Rezonantka            | uniwersum — peron metra, Rezonans               |
| `splash-56-bar-hutnikow.webp`          | Bar Hutników          | uniwersum — bar w dzielnicy Hut                 |
| `splash-57-przed-switem.webp`          | Przed świtem          | uniwersum — dolne miasto Neo-Rydu               |
