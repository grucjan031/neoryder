# Kalibracja prób „Na czas”

Podstawą jest mniejszy z dwóch czasów: modelu i ukończonej próby bota r24 na Normalnym bez assist. Przy porażce decyduje model. Złoto wynosi 110% podstawy, co najmniej sumę obowiązkowych timerów. Srebro i brąz wynoszą 135% i 180% niezaokrąglonego złota. Każdy próg zaokrąglamy w górę do 5 s. Jeśli brąz po zaokrągleniu jest krótszy niż ukończona próba normalna, podnosimy go do 110% czasu bota, również w górę do 5 s.

Średnia prędkość wynosi 9.63 m/s. Porównujemy pełny cykl sprint/regeneracja w marszu z cyklem marsz/doskok, z kosztem staminy, opóźnieniem i odnowieniem. Model stosuje zwycięską średnią także na krótkich odcinkach. Odprawa, radio przy wyjściu, opcjonalne interakcje i limity porażki dodają 0 s.

Kolejność z objectiveOrder jest sprawdzana względem unlockAfter. W obrębie odcinka między celami punkty kontrolne i strefy radia trafiają w miejsce najmniejszego wydłużenia łamanej. Sygnały odrodzenia podczas obrony dodają 0 m. Odcinek bez opisanej drogi w poziomie bez znaczników ma mnożnik 1,25. Punkty modelują trasę orientacyjną, bez rekonstrukcji kolizji, utraty prędkości na zakręcie i resetów. Mnożnik ruchu 1,15 pochodzi z kontroli M12. Od chwili uzbrojenia zapalnik odlicza również podczas marszu. Przy obronie przed wyjściem można podejść do krawędzi strefy jeszcze w trakcie odliczania. Walka wewnątrz obrony dodaje 0 s.

W M16 i M18 odległości pochodzą z grafu ArenaNavigation używanego przez eskortę. NPC idzie do stanowiska i wyjścia. Kraty wymagające pominiętego celu opcjonalnego są zamknięte. Scenariusz zakłada 0 alarmów opcjonalnych. W M12 droga na podwyższone stanowiska biegnie po schodach i kładce z geometrii poziomu. W M11 zakładamy trzy czynne węzły i 0 napraw.

| Misja                  | Model przed | Model po | Bot normal   | Bot assist   | Przed Z/S/B | Po Z/S/B    | Źródło             | Trasa / timery / walka (s) |
| ---------------------- | ----------: | -------: | ------------ | ------------ | ----------- | ----------- | ------------------ | -------------------------- |
| m01-maszty             |       125.1 |    119.7 | 101.9        | 107.9        | 140/190/250 | 115/155/205 | bot                | 31.7 / 27.5 / 60.5         |
| m02-punkt-kontrolny    |        51.4 |     51.4 | 68.2         | 55.9         | 60/80/105   | 60/80/105   | model              | 26.0 / 8.0 / 17.4          |
| m03-list-przewozowy    |       148.8 |    148.8 | 194.2        | 157.6        | 165/225/295 | 165/225/295 | model              | 29.1 / 94.0 / 25.7         |
| m04-ladunek-klasy-k    |        86.4 |    105.9 | 488.1        | 428.6        | 95/130/175  | 120/160/540 | model, brąz z bota | 2.1 / 77.1 / 26.7          |
| m05-adiutant           |        46.4 |     46.4 | 50.4         | 46.5         | 55/70/95    | 55/70/95    | model              | 29.3 / 2.0 / 15.0          |
| m06-odlewnia           |        82.6 |     82.6 | 109.0        | 93.4         | 95/125/165  | 95/125/165  | model              | 27.4 / 5.0 / 50.2          |
| m07-nocny-dyzur        |        71.5 |     71.5 | 212.8        | 336.3        | 80/110/145  | 80/110/235  | model, brąz z bota | 38.7 / 13.5 / 19.3         |
| m08-kwarantanna        |        94.4 |     93.7 | 85.8         | 91.1         | 105/145/190 | 95/130/170  | bot                | 27.8 / 35.0 / 30.9         |
| m09-brat               |       116.2 |    115.2 | 277.3        | 193.3        | 130/175/235 | 130/175/310 | model, brąz z bota | 26.9 / 63.5 / 24.9         |
| m10-archiwum           |        86.8 |     82.7 | 80.8         | 79.8         | 100/130/175 | 90/125/165  | bot                | 24.5 / 45.0 / 13.2         |
| m11-nadajnik           |       237.4 |    237.4 | 259.0        | 235.5        | 265/355/475 | 265/355/475 | model              | 23.4 / 214.0 / 0.0         |
| m12-sluza              |        44.9 |     45.0 | 81.5         | 66.1         | 50/70/90    | 50/70/90    | model              | 35.0 / 10.0 / 0.0          |
| m13-kamerton           |       106.0 |    106.0 | 246.8        | 130.3        | 120/160/210 | 120/160/275 | model, brąz z bota | 24.3 / 56.5 / 25.2         |
| m14-palacz             |        80.5 |     80.5 | 104.8        | 127.6        | 90/120/160  | 90/120/160  | model              | 26.3 / 34.0 / 20.1         |
| m15-kamienna           |       210.7 |    210.7 | 282.5        | 286.3        | 235/315/420 | 235/315/420 | model              | 16.5 / 187.0 / 7.2         |
| m16-sala-monitorow     |        76.4 |     55.6 | 63.8         | 62.3         | 85/115/155  | 65/85/115   | model              | 27.6 / 28.0 / 0.0          |
| m17-przerwa-w-dostawie |        56.2 |     56.2 | 94.3         | 89.4         | 65/85/115   | 65/85/115   | model              | 41.3 / 8.5 / 6.3           |
| m18-strojenie          |        43.9 |     40.2 | 51.4         | 76.5         | 50/70/90    | 45/60/80    | model              | 28.2 / 1.0 / 11.0          |
| m19-pion               |       210.8 |    210.8 | 211.6        | 210.2        | 235/315/420 | 235/315/420 | model              | 198.8 / 7.0 / 5.0          |
| m20-cisza              |        61.5 |     61.5 | porażka 39.4 | porażka 51.4 | 70/95/125   | 70/95/125   | model              | 11.3 / 29.5 / 20.7         |

## m01-maszty

311.0 m: start → mast-1 → cp-po-maszcie-1 → mast-2 → helix → cp-po-helixie → mast-3 → cp-ewakuacja → exit.

Timery: mast-1 8.5 s, mast-2 8.5 s, mast-3 8.5 s, exit 2.0 s. Walka: patrol-wejscie 3.4 s, oslona-pierwszego 6.1 s, patrol-tunel 8.4 s, oslona-drugiego 9.9 s, patrol-rusztowania 8.4 s, patrol-plac 11.4 s, oslona-trzeciego 12.9 s. Omijalne (0 s): reinforce-mast-1, reinforce-mast-2, reinforce-mast-3. Podczas obrony lub transferu (0 dodatkowych s): —. Ruch podczas odliczania obejmuje 45.5 m kolejnych odcinków.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): mast-1 19.8/5.4/2.5, cp-po-maszcie-1 4.8/2.5/0.0, mast-2 23.7/7.3/2.5, helix 2.4/1.6/0.0, cp-po-helixie 1.6/0.0/0.0, mast-3 34.4/15.0/2.5, cp-ewakuacja 8.3/6.8/0.0, exit 7.0/5.6/2.0.

## m02-punkt-kontrolny

217.9 m: start → cp-bocznica → cp-plac → cell-1 → cell-2 → cp-zbiorka → cell-3 → executor → cp-ewakuacja → exit.

Timery: cell-1 2.0 s, cell-2 2.0 s, cell-3 2.0 s, exit 2.0 s. Walka: patrol-kordon 5.0 s, rampa 6.9 s, egzekutor 5.6 s. Omijalne (0 s): straz-cel, poscig-1, poscig-2, oslona-suwnicy, poscig-3. Podczas obrony lub transferu (0 dodatkowych s): —.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-bocznica 9.4/3.9/0.0, cp-plac 11.2/5.8/0.0, cell-1 11.1/7.4/2.0, cell-2 8.1/4.1/2.0, cp-zbiorka 3.0/3.0/0.0, cell-3 14.0/8.4/2.0, executor 5.7/2.7/0.0, cp-ewakuacja 2.0/0.0/0.0, exit 3.6/1.3/2.0.

Odchylenie 33%. Najdłuższy odcinek prowadzi do `cell-3` i zajmuje 14.0 s, w tym 8.4 s z widocznym wrogiem i 2.0 s rosnącego postępu celu. Model całej misji przewiduje 26.0 s ruchu, 8.0 s timerów i 17.4 s blokujących walk.

## m03-list-przewozowy

243.8 m: start → cp-plac-celny → cp-przedpole → cp-magazyn → terminal → cp-dok → exit.

Timery: terminal 92.0 s, exit 2.0 s. Walka: patrol-nabrzeze 6.9 s, oslona-celna 8.3 s, posterunek-magazynu 10.5 s. Omijalne (0 s): pierwsza-zmiana, poscig. Podczas obrony lub transferu (0 dodatkowych s): transfer-1, transfer-2, transfer-3.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-plac-celny 11.9/4.1/0.0, cp-przedpole 44.0/27.6/0.0, cp-magazyn 16.1/12.1/0.0, terminal 110.5/31.8/90.0, cp-dok 6.2/3.0/0.0, exit 5.5/3.0/2.0.

Odchylenie 31%. Najdłuższy odcinek prowadzi do `terminal` i zajmuje 110.5 s, w tym 31.8 s z widocznym wrogiem i 90.0 s rosnącego postępu celu. Model całej misji przewiduje 29.1 s ruchu, 94.0 s timerów i 25.7 s blokujących walk.

## m04-ladunek-klasy-k

246.0 m: start → barricade → laser → switch-1 → cp-za-rogatka → carts → switch-2 → cp-przed-rozjazdem → executor → cp-tunel → payload → exit.

Timery: barricade 2.0 s, laser 2.0 s, switch-1 2.0 s, carts 2.0 s, switch-2 2.0 s, exit 2.0 s, payload 65.1 s. Walka: patrol 5.0 s, rogatka 6.5 s, wschodni 8.2 s, executor 7.1 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): —. Przejazd wagonu: 228 m przy 3.5 m/s; gracz musi pozostać w promieniu 9 m. Wspólny odcinek eskorty: 228.0 m. Wagon stoi przy wrogu w promieniu 22 m. Model przewiduje usunięcie fal sabotażystów. Odjazd z postojów zależy od celów: barricade, laser, switch-1, carts, switch-2, executor.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): barricade 12.4/4.0/2.0, laser 39.0/2.9/2.0, switch-1 18.2/3.5/2.0, cp-za-rogatka 4.1/0.0/0.0, carts 346.1/8.1/2.0, switch-2 16.6/0.7/2.0, cp-przed-rozjazdem 4.2/0.0/0.0, executor 16.0/10.6/0.0, cp-tunel 19.7/0.0/0.0, payload 9.2/0.0/0.0, exit 2.7/0.0/2.0.

Odchylenie 361%. Najdłuższy odcinek prowadzi do `carts` i zajmuje 346.1 s, w tym 8.1 s z widocznym wrogiem i 2.0 s rosnącego postępu celu. Model całej misji przewiduje 2.1 s ruchu, 77.1 s timerów i 26.7 s blokujących walk. Stany wagonu w całej próbie (s) — waitingPlayer 224.0, moving 65.1, contested 191.4, holding 4.9, arrived 2.7.

## m05-adiutant

245.6 m: start → estakada → suwnice → ladowisko → karta → exit.

Timery: exit 2.0 s. Walka: snajperzy 6.3 s, oslona-ladowiska 8.8 s. Omijalne (0 s): tylna-straz, tarcze-suwnic. Podczas obrony lub transferu (0 dodatkowych s): —. Dwie boczne trasy nad/pod grodzią: 0 s za straż i tarcze.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): estakada 12.6/4.8/0.0, suwnice 19.8/15.9/0.0, ladowisko 2.9/0.6/0.0, karta 12.2/7.0/0.0, exit 2.9/0.0/2.0.

## m06-odlewnia

229.4 m: start → cp-piece → cp-formowanie → cp-przedpokoj → cp-przed-arena → brandt → cp-po-brandcie → server → exit.

Timery: server 3.0 s, exit 2.0 s. Walka: patrol-sluza 6.9 s, piece 10.3 s, formowanie-front 8.5 s, formowanie-tyl 10.1 s, straz 6.7 s, brandt 7.8 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): —.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-piece 9.1/4.5/0.0, cp-formowanie 13.3/5.9/0.0, cp-przedpokoj 34.1/15.0/0.0, cp-przed-arena 19.0/11.8/0.0, brandt 24.0/17.3/0.0, cp-po-brandcie 1.4/0.0/0.0, server 4.9/0.0/3.0, exit 3.2/0.0/2.0.

Odchylenie 32%. Najdłuższy odcinek prowadzi do `cp-przedpokoj` i zajmuje 34.1 s, w tym 15.0 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 27.4 s ruchu, 5.0 s timerów i 50.2 s blokujących walk.

## m07-nocny-dyzur

324.5 m: start → cp-ulica → cp-kuchnia → krata → cp-pomost → cp-hala → cp-magazyn → kapsula → cp-serwerownia → serwer → cp-targ → cp-winda → exit.

Timery: krata 1.5 s, serwer 9.0 s, exit 3.0 s. Walka: poscig-targ-1 6.7 s, poscig-targ-2 6.1 s, blokada-windy 6.6 s. Omijalne (0 s): cisza-hala, cisza-magazyn, alarm-hala, wieza-magazynu, alarm-serwerownia. Podczas obrony lub transferu (0 dodatkowych s): czujnik-serwera.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-ulica 1.6/0.0/0.0, cp-kuchnia 2.6/0.0/0.0, krata 3.0/0.0/1.5, cp-pomost 0.8/0.0/0.0, cp-hala 5.7/0.0/0.0, cp-magazyn 19.0/5.6/0.0, kapsula 8.2/2.0/0.0, cp-serwerownia 2.1/0.0/0.0, serwer 12.4/3.4/8.0, cp-targ 2.7/1.6/0.0, cp-winda 151.6/80.5/0.0, exit 3.3/0.0/3.0.

Odchylenie 197%. Najdłuższy odcinek prowadzi do `cp-winda` i zajmuje 151.6 s, w tym 80.5 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 38.7 s ruchu, 13.5 s timerów i 19.3 s blokujących walk.

## m08-kwarantanna

239.0 m: start → cp-skrzydlo-a → sluza-a → grupa-a → cp-skrzydlo-b → sluza-b → grupa-b → cp-dziedziniec → sluza-c → grupa-c → cp-winda → ewakuacja → exit.

Timery: sluza-a 2.0 s, sluza-b 2.0 s, sluza-c 2.0 s, ewakuacja 27.0 s, exit 2.0 s. Walka: kordon 5.0 s, oslona-a 8.8 s, oslona-b 8.8 s, oslona-c 8.4 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): ewakuacja-1, ewakuacja-2. Ruch podczas odliczania obejmuje 6.0 m kolejnych odcinków.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-skrzydlo-a 15.6/10.2/0.0, sluza-a 3.8/0.0/2.0, grupa-a 1.7/0.0/0.0, cp-skrzydlo-b 12.9/7.5/0.0, sluza-b 3.9/0.0/2.0, grupa-b 1.7/0.0/0.0, cp-dziedziniec 4.8/2.4/0.0, sluza-c 6.5/4.5/2.0, grupa-c 2.0/0.0/0.0, cp-winda 1.3/0.0/0.0, ewakuacja 27.2/7.1/25.0, exit 4.4/1.3/2.0.

## m09-brat

233.0 m: start → cp-kontrola → cp-pokaz → cp-przed-tymonem → tymon → opaska → cp-rampa → brama → exit.

Timery: opaska 1.5 s, brama 60.0 s, exit 2.0 s. Walka: kordon 5.0 s, kontrola 6.5 s, oslona 6.9 s, tymon 6.6 s. Omijalne (0 s): poscig. Podczas obrony lub transferu (0 dodatkowych s): obrona-1, obrona-2, obrona-3. Pojmanie przy 15% HP, liniowa część TTK. Ruch podczas odliczania obejmuje 8.0 m kolejnych odcinków.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-kontrola 8.3/1.7/0.0, cp-pokaz 23.6/10.7/0.0, cp-przed-tymonem 15.7/5.1/0.0, tymon 13.3/11.3/0.0, opaska 2.4/2.4/1.5, cp-rampa 10.1/10.1/0.0, brama 199.1/173.3/60.0, exit 4.9/4.9/2.0.

Odchylenie 141%. Najdłuższy odcinek prowadzi do `brama` i zajmuje 199.1 s, w tym 173.3 s z widocznym wrogiem i 60.0 s rosnącego postępu celu. Model całej misji przewiduje 26.9 s ruchu, 63.5 s timerów i 24.9 s blokujących walk.

## m10-archiwum

239.3 m: start → cp-pasaz → cp-wieza → sluza → cp-archiwum → transfer → rdzen → cp-szyb → exit.

Timery: sluza 2.0 s, transfer 32.0 s, rdzen 8.0 s, exit 3.0 s. Walka: straz-archiwum 6.8 s, blokada-szybu 6.5 s. Omijalne (0 s): alarm-pasaz, poscig. Podczas obrony lub transferu (0 dodatkowych s): transfer-1, transfer-2. Ruch podczas odliczania obejmuje 34.2 m kolejnych odcinków.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-pasaz 2.3/0.0/0.0, cp-wieza 10.6/3.7/0.0, sluza 13.3/5.4/2.0, cp-archiwum 1.2/0.0/0.0, transfer 33.1/14.2/30.0, rdzen 8.8/0.0/3.0, cp-szyb 4.9/2.6/0.0, exit 6.6/5.2/3.0.

## m11-nadajnik

196.0 m: start → cp-przed-masztem → transmisja → cp-przed-placem → zejscie-kanal.

Timery: transmisja 212.0 s, zejscie-kanal 2.0 s. Walka: —. Omijalne (0 s): patrol, agregaty, gzyms, poscig. Podczas obrony lub transferu (0 dodatkowych s): zwiad, zachod, ostrzel, dwa-wezly, desant.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-przed-masztem 20.8/10.9/0.0, transmisja 215.1/37.6/210.0, cp-przed-placem 18.1/10.9/0.0, zejscie-kanal 5.0/0.0/2.0.

## m12-sluza

292.8 m: start → cp-start → cp-przed-a → schody-komora-a → grodz-1 → cp-po-pierwszej → osad-0 → osad-1 → cp-przed-b → schody-komora-b → wejście-kładka → cp-obudowa → zejście-kładka → grodz-2 → grodz-3 → cp-po-trzeciej → zamek → exit.

Timery: grodz-1 2.0 s, grodz-2 2.0 s, grodz-3 2.0 s, zamek 3.0 s, exit 1.0 s. Walka: —. Omijalne (0 s): inspekcja, straz, pompy, wiezyczki. Podczas obrony lub transferu (0 dodatkowych s): —.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): filtr-lewy 11.3/6.5/2.0, filtr-drugi 5.4/0.0/2.0, cp-start 10.3/0.0/0.0, cp-przed-a 7.5/0.0/0.0, schody-komora-a 0.4/0.0/0.0, grodz-1 8.8/3.2/2.0, cp-po-pierwszej 0.7/0.0/0.0, osad-0 0.6/0.0/0.0, osad-1 6.4/0.0/0.0, cp-przed-b 0.2/0.0/0.0, schody-komora-b 4.7/4.0/0.0, wejście-kładka 5.8/3.9/0.0, cp-obudowa 0.9/0.0/0.0, zejście-kładka 1.3/0.0/0.0, grodz-2 4.9/0.0/2.0, grodz-3 3.1/0.0/2.0, cp-po-trzeciej 0.8/0.0/0.0, zamek 5.2/0.0/3.0, exit 3.0/0.0/1.0.

Odchylenie 81%. Najdłuższy odcinek prowadzi do `filtr-lewy` i zajmuje 11.3 s, w tym 6.5 s z widocznym wrogiem i 2.0 s rosnącego postępu celu. Model całej misji przewiduje 35.0 s ruchu, 10.0 s timerów i 0.0 s blokujących walk.

## m13-kamerton

203.6 m: start → cp-przed-wsch → skrzydlo-wsch → cp-przed-zach → skrzydlo-zach → cp-przed-pln → skrzydlo-pln → cp-przed-hala → lind → cp-po-walce → dokumenty → ewakuacja.

Timery: skrzydlo-wsch 17.5 s, skrzydlo-zach 17.5 s, skrzydlo-pln 17.5 s, dokumenty 3.0 s, ewakuacja 1.0 s. Walka: Magazyn 5.0 s, Lind 20.3 s. Omijalne (0 s): Galeria, Obstawa, Wieze, Wieza-wschodnia. Podczas obrony lub transferu (0 dodatkowych s): Wsch1, Wsch2, Zach1, Zach2, Pln1, Pln2.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-przed-wsch 22.7/14.6/0.0, skrzydlo-wsch 23.8/2.7/15.0, cp-przed-zach 4.1/0.0/0.0, skrzydlo-zach 27.0/3.9/15.0, cp-przed-pln 2.4/0.0/0.0, skrzydlo-pln 91.6/67.6/15.0, cp-przed-hala 4.9/0.0/0.0, lind 63.4/44.4/0.0, cp-po-walce 0.4/0.0/0.0, dokumenty 3.7/0.0/3.0, ewakuacja 2.7/0.0/1.0.

Odchylenie 133%. Najdłuższy odcinek prowadzi do `skrzydlo-pln` i zajmuje 91.6 s, w tym 67.6 s z widocznym wrogiem i 15.0 s rosnącego postępu celu. Model całej misji przewiduje 24.3 s ruchu, 56.5 s timerów i 25.2 s blokujących walk.

## m14-palacz

220.6 m: start → cp-przed-pompami → przekaznik-a → punkt-a → cp-przed-nastawnia → cp-przed-wezlem → przekaznik-b → dowodca → tablet → cp-po-walce → zejscie.

Timery: przekaznik-a 1.5 s, punkt-a 30.0 s, przekaznik-b 1.5 s, zejscie 1.0 s. Walka: zasadzka 9.1 s, dowodca 11.1 s. Omijalne (0 s): uliczka, obstawa, niedobitki. Podczas obrony lub transferu (0 dodatkowych s): przelot.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-przed-pompami 6.5/2.8/0.0, przekaznik-a 2.2/0.0/1.5, punkt-a 30.2/0.3/30.0, cp-przed-nastawnia 4.2/0.0/0.0, cp-przed-wezlem 5.5/5.2/0.0, przekaznik-b 4.1/4.1/1.5, dowodca 42.9/42.4/0.0, tablet 0.9/0.0/0.0, cp-po-walce 1.7/0.0/0.0, zejscie 6.6/0.9/1.0.

Odchylenie 30%. Najdłuższy odcinek prowadzi do `dowodca` i zajmuje 42.9 s, w tym 42.4 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 26.3 s ruchu, 34.0 s timerów i 20.1 s blokujących walk.

## m15-kamienna

138.2 m: start → antresola → lacznosc → magazyn → zastawka → szyb.

Timery: antresola 75.0 s, lacznosc 35.0 s, zastawka 72.0 s, szyb 1.0 s, zalanie 4.0 s. Walka: ekstrakcja 7.2 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): wylom, kladka, napor.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): schody-antresoli-0 5.5/0.6/0.0, schody-antresoli-1 4.5/1.3/0.0, schody-antresoli-3 2.2/0.0/0.0, antresola 66.7/0.0/66.7, przejście-0 1.2/0.5/0.0, przejście-1 8.5/6.2/0.0, przejście-2 0.5/0.0/0.0, przejście-3 4.8/0.9/0.0, przejście-4 2.1/1.5/0.0, lacznosc 35.2/0.6/35.0, magazyn 60.0/33.9/60.0, zastawka 72.0/0.0/0.0, powrót-0 0.8/0.0/0.0, powrót-1 0.8/0.0/0.0, powrót-2 7.5/0.6/0.0, powrót-3 0.3/0.0/0.0, powrót-4 2.0/0.0/0.0, powrót-5 2.6/0.0/0.0, powrót-6 3.0/0.0/0.0, szyb 2.2/0.0/1.0.

Odchylenie 34%. Najdłuższy odcinek prowadzi do `zastawka` i zajmuje 72.0 s, w tym 0.0 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 16.5 s ruchu, 187.0 s timerów i 7.2 s blokujących walk.

## m16-sala-monitorow

221.1 m: start → brama → cp-przed-hala → wlaz → cp-przed-korytarzem → korytarz → cp-przed-sala → sala → cp-marta → pobieranie → szyb.

Timery: brama 0.5 s, wlaz 1.5 s, pobieranie 25.0 s, szyb 1.0 s. Walka: —. Omijalne (0 s): kameryHali, wartownikHali, alarm-korytarz, alarm-korytarz-przedpole, kameraPrzedpola, wartaPrzedpola, wartaPolnocna. Podczas obrony lub transferu (0 dodatkowych s): ochrona-sali-1, ochrona-sali-2. Dogonienie prowadzącego: 212.1 m przy 8 m/s. Wyjścia grodzi służą do awaryjnego przestawienia NPC. Wspólny odcinek eskorty: 212.1 m.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): brama 2.9/0.0/0.5, cp-przed-hala 2.7/0.0/0.0, wlaz 7.6/2.0/1.5, cp-przed-korytarzem 5.8/0.9/0.0, korytarz 4.7/0.6/0.0, cp-przed-sala 4.2/0.6/0.0, sala 1.7/0.0/0.0, cp-marta 1.0/0.0/0.0, pobieranie 26.6/0.0/25.0, szyb 6.6/0.0/1.0.

## m17-przerwa-w-dostawie

346.1 m: start → huty → szyna-1 → bulwar → szyna-2 → tama → szyna-3 → szyb.

Timery: huty 2.5 s, bulwar 2.5 s, tama 2.5 s, szyb 1.0 s. Walka: huty-elita 2.1 s, bulwar-elita 2.1 s, tama-elita 2.1 s. Omijalne (0 s): huty-patrol, huty-obstawa, bulwar-patrol, bulwar-obstawa, tama-patrol, tama-obstawa. Podczas obrony lub transferu (0 dodatkowych s): —.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): huty 27.1/10.7/2.6, szyna-1 8.5/0.0/0.0, bulwar 20.3/12.9/2.5, szyna-2 9.3/2.4/0.0, tama 20.9/8.1/2.5, szyna-3 6.3/0.0/0.0, szyb 1.9/0.0/1.0.

Odchylenie 68%. Najdłuższy odcinek prowadzi do `huty` i zajmuje 27.1 s, w tym 10.7 s z widocznym wrogiem i 2.6 s rosnącego postępu celu. Model całej misji przewiduje 41.3 s ruchu, 8.5 s timerów i 6.3 s blokujących walk.

## m18-strojenie

234.6 m: start → cp-przed-targiem → targ → cp-przed-wezlem → wezel → cp-przed-placem → tymon → przekaznik → winda.

Timery: winda 1.0 s. Walka: wezel 8.1 s, tymon 1.9 s, przekaźnik 1.0 s. Omijalne (0 s): krag, pasaz, obstawa. Podczas obrony lub transferu (0 dodatkowych s): —. Dogonienie prowadzącego: 38.1 m przy 8 m/s. Wyjścia grodzi służą do awaryjnego przestawienia NPC. Wspólny odcinek eskorty: 38.1 m. Pojmanie przy 10% HP, liniowa część TTK. Obiekt neutralny (przekaźnik): 45 HP / 45.2 DPS blastera na bossach.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-przed-targiem 4.4/0.0/0.0, targ 0.9/0.0/0.0, cp-przed-wezlem 11.2/4.3/0.0, wezel 15.5/13.1/0.0, podejście-0 0.9/0.0/0.0, podejście-1 0.3/0.0/0.0, podejście-2 0.7/0.0/0.0, cp-przed-placem 2.7/0.0/0.0, tymon 1.3/1.1/0.0, przekaznik 1.3/1.3/0.0, winda 12.2/4.2/1.0.

Odchylenie 28%. Najdłuższy odcinek prowadzi do `wezel` i zajmuje 15.5 s, w tym 13.1 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 28.2 s ruchu, 1.0 s timerów i 11.0 s blokujących walk.

## m19-pion

116.0 m: start → kod-1 → jazda-1 → kod-2 → jazda-2 → kratownica → kod-3 → jazda-3 → cp-przed-sluza → sluza → wejscie.

Timery: kod-1 1.5 s, kod-2 1.5 s, kod-3 1.5 s, sluza 2.0 s, wejscie 0.5 s. Walka: straz 5.0 s. Omijalne (0 s): mijanka1p30, mijanka1p60, wieze, mijanka2p35, mijanka3p50. Podczas obrony lub transferu (0 dodatkowych s): —. Windy 185.0 s z zerwaniem hamulca.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): kod-1 2.2/0.0/1.5, jazda-1 60.0/2.5/0.0, kod-2 5.5/0.0/1.5, jazda-2 55.0/7.7/0.0, kratownica 4.3/0.0/0.0, kod-3 2.2/0.0/1.5, jazda-3 70.0/3.0/0.0, cp-przed-sluza 9.8/6.5/0.0, sluza 2.1/0.0/2.0, wejscie 0.5/0.0/0.5.

## m20-cisza

94.8 m: start → cp-hala → obrona → nosnik → transfer → rdzen → transmisja.

Timery: nosnik 1.5 s, transfer 28.0 s. Walka: obstawa 10.1 s, rdzeń 10.6 s. Omijalne (0 s): anteny, bufor, galeria, szyny. Podczas obrony lub transferu (0 dodatkowych s): port, desant. Obiekt neutralny (rdzeń): 480 HP / 45.2 DPS blastera na bossach.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-hala 16.5/12.9/0.0, obrona 17.3/16.7/0.0, nosnik 1.7/0.0/1.5, transfer 4.0/4.0/4.0.

## Kontrola na żywo

M12, seed `KAL-Z1`, Chromium i zegar symulacji gry. W zwykłej próbie automat zginął przy x=88,73 m po 12,52 s. W osobnym pomiarze z ochroną przed obrażeniami przeszedł wszystkie grodzie i zakończył misję wejściem na wyjście. Używał klawiatury i myszy. Jedyną komendą gry w drugim przebiegu było włączenie ochrony. Dane schodów i poprzecznej kładki w komorze B weszły do trasy po próbie, w której automat przeszedł pod stanowiskiem na wysokości 3,60 m.

| Pomiar M12                                                                 |            Wynik |
| -------------------------------------------------------------------------- | ---------------: |
| Czas na zegarze przy wyjściu                                               |          49,19 s |
| Ruch po odjęciu czasu przed startem sterowania i oczekiwania na interakcje |          39,62 s |
| Model ruchu                                                                |          30,35 s |
| Różnica                                                                    | +9,27 s (+30,5%) |
| Złoto / srebro                                                             |        45 / 60 s |

Przebieg mieści się w srebrze. Automat biegł sprintem, korygował pozycję osobno w obu osiach i skakał po zatrzymaniu na przeszkodzie. Model przewiduje sprawny ruch po łamanej z korzystniejszym cyklem doskoków. Osiągalność złota przy aktywnych obrażeniach pozostaje do sprawdzenia przez gracza lub R24. Odbiór lokalny po `npm run build` uruchamia `node src/balance/checkSpeedrunLive.mjs --route-only`. Bez flagi obowiązują zwykłe obrażenia.
