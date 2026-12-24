# run29 — Wesołe miasteczko „Kometa”

Lunapark zamknięto w środku sezonu, a pisma o odłączeniu prądu nikt nie podpisał. Karuzela, diabelski młyn i statek kręcą się więc dalej, w deszczu i bez gości. Kurogane przejmuje teren („karuzela o tym nie wie”). Pierwsza mapa zwykłego runu, która jest przede wszystkim pod gołym niebem: gracz wchodzi przez kasę i bramę na południu, wychodzi zapleczem młyna na północnym wschodzie. Sylwetkę tworzą młyn (20 m), karuzela, statek i drewniana kolejka za płotem.

Generator: `tools/arenas/run/run29.mjs`, układ `_run29Kometa.mjs`, zestaw `_placeKit.mjs`. Pogoda i motyw `cometPark` (mżawka, kałuże, panorama, hemi 3,5). Barwy: butelkowa zieleń desek, fiolet, krem i ochra; żarówki bursztynowe i białe.

## Układ (X na wschód, Z na południe), 63 × 60 m

| Miejsce                      | Rzut                   | Treść                                                                                                             |
| ---------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Plac wejściowy               | x −13…13, z 21…30      | kasy biletowe, barierki kolejki, brama z neonem, plan parku; trzy wyjścia (brama, luka na zachód, luka na wschód) |
| Karuzela                     | x −10…13, z −8…21      | obracany baldachim i 20 koni na dwóch kręgach, płotek, tyły bud z plakatami                                       |
| Alejka bud                   | x −31…−10, z −8…30     | dwie strzelnice z kaczkami, dwa rzuty kółkiem, wóz wróżki, namiot, siłomierz, wata, tablica do zdjęć              |
| Autodrom                     | x 14…31, z 2…19, y 0,6 | podest z trzema wejściami, dziewięć samochodzików jako osłony, siatka na suficie, płyta pod prądem                |
| Strefa jedzenia              | x 13…31, z 20…30       | kiosk, stoliki pod parasolami, kaczka 2 m w cylindrze                                                             |
| Statek i młyn                | x −4…31, z −22…1       | bujający się statek, młyn z 15 gondolami, podest wsiadania (y 0,6)                                                |
| Tunel strachu i krypta       | x −31…−17, z −23…−8    | fasada-twarz, tor z wagonikami, duchy, trumny, dyktowe drzewa                                                     |
| Gabinet luster               | x −17…−10, z −23…−8    | labirynt ośmiu tafli i osiem luster ściennych z prawdziwym, krzywym odbiciem                                      |
| Taras tunelu i peron kolejki | y 4,4                  | dach tunelu, kładka, peron pod pasiastym dachem; trzy biegi schodów                                               |
| Warsztat pod peronem         | x −5…13, z −29,7…−22   | konie na stojakach, wagon w naprawie, warsztaty, nocny stróż                                                      |
| Podwórze techniczne          | x −31…−5, z −30…−23    | agregaty, kontener, zdjęta gondola nr 13                                                                          |

## Easter eggi

Dopisek na planie „nie wsiadaj do nr 13”, gondola nr 13 na podwórzu i puste szesnaste miejsce na kole; plakat wróżki „Wiem, że tu jesteś” i jej wróżba; lustra, które nie pokazują gracza; kaczka-nagroda w cylindrze dyrektora, której nikt nie wygrał; stróż śpiący w warsztacie, bo nikt nie odwołał dyżuru.

## Mechanizmy

Dźwignia przy schodach peronu zrzuca skrzynię z dźwigu obok młyna; zawór w tunelu uruchamia wytwornicę mgły (gorąca para na pierwszym zakręcie); przycisk Zenobii w gabinecie luster daje zapas i wróżbę. Do tego dwie beczki wybuchowe i pole elektryczne na płycie autodromu.

## Modele, tekstury, silnik

47 modeli `run29_*` (`tools/blender/sets/run29_kometa.py`), 17 tekstur Codexa (`mapyD.py run29`). Ruch daje `spinner` (karuzela, młyn, statek). Nowy element `mirror` (`src/render/city/mirror.ts`) to krzywe zwierciadła ze wspólną sondą odbić; sonda powstaje raz na grupę, po podejściu gracza.

## Weryfikacja (24 grudnia 2026)

- `map:qa`: 0 błędów, 0 ostrzeżeń. Wyjątki: `modelOverlap` torów `run29_rail` pod wagonikami.
- `playerProbe --advanced`: brak upadków, wyjść poza obrys, pułapek i azylów; 9 pojedynczych punktów bez trasy wroga.
- `collisionAudit`: przestrzały tylko między żarówkami bramy (0,21 m) i na krawędzi kapelusza fasady (0,07 m); blokady w powietrzu to głównie obrys panelu neonu nad autodromem. Niewidzialne ściany: granica nad płotem, tor młyna, statku i karuzeli za barierkami.
- Testy `run29Navigation.test.ts`, `mirror.test.ts`, `spinner.test.ts`.
- Zrzuty: `node tools/screens/placeShots.mjs run29` (33 kadry), obejrzane.

## Ocena

9,0/10: bezsensy 1,8; detal 1,8; nastrój 1,9; czytelność 1,6; charakter 1,9.

Znane słabe miejsca: ruchome elementy są kosmetyczne, więc karuzela, młyn i statek stoją za niewidzialną barierą; odbicia w lustrach są statyczne; w alejce i na tarasie skrzynie są osłoną powtarzaną z innych map; panele barw obok drzwi tunelu są gładkie. Mapa jest szeroka i ma dużo świateł widocznych naraz (94 wpisy `drawBudget` w QA), wydajność sprawdzono tylko na komputerze deweloperskim (60 kl./s w zrzutach). Nie sprawdzono ręcznej rozgrywki z falami.
