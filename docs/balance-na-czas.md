# Kalibracja prób „Na czas”

Podstawą jest mniejszy z dwóch czasów: modelu i ukończonej próby bota r24 na Normalnym bez assist. Przy porażce decyduje model. Złoto wynosi 110% podstawy, co najmniej sumę obowiązkowych timerów. Srebro i brąz wynoszą 135% i 180% niezaokrąglonego złota. Każdy próg zaokrąglamy w górę do 5 s. Jeśli brąz po zaokrągleniu jest krótszy niż ukończona próba normalna, podnosimy go do 110% czasu bota, również w górę do 5 s.

Średnia prędkość wynosi 9.63 m/s. Porównujemy pełny cykl sprint/regeneracja w marszu z cyklem marsz/doskok, z kosztem staminy, opóźnieniem i odnowieniem. Model stosuje zwycięską średnią także na krótkich odcinkach. Odprawa, radio przy wyjściu, opcjonalne interakcje i limity porażki dodają 0 s.

Kolejność z objectiveOrder jest sprawdzana względem unlockAfter. W obrębie odcinka między celami punkty kontrolne i strefy radia trafiają w miejsce najmniejszego wydłużenia łamanej. Sygnały odrodzenia podczas obrony dodają 0 m. Odcinek bez opisanej drogi w poziomie bez znaczników ma mnożnik 1,25. Punkty modelują trasę orientacyjną, bez rekonstrukcji kolizji, utraty prędkości na zakręcie i resetów. Mnożnik ruchu 1,15 pochodzi z kontroli M12. Od chwili uzbrojenia zapalnik odlicza również podczas marszu. Przy obronie przed wyjściem można podejść do krawędzi strefy jeszcze w trakcie odliczania. Walka wewnątrz obrony dodaje 0 s.

W M16 i M18 odległości pochodzą z grafu ArenaNavigation używanego przez eskortę. NPC idzie do stanowiska i wyjścia. Kraty wymagające pominiętego celu opcjonalnego są zamknięte. Scenariusz zakłada 0 alarmów opcjonalnych. W M12 droga na podwyższone stanowiska biegnie po schodach i kładce z geometrii poziomu. W M11 zakładamy trzy czynne węzły i 0 napraw.

| Misja                  | Model przed | Model po | Bot normal | Bot assist | Przed Z/S/B | Po Z/S/B    | Źródło             | Trasa / timery / walka (s) |
| ---------------------- | ----------: | -------: | ---------- | ---------- | ----------- | ----------- | ------------------ | -------------------------- |
| m01-maszty             |       125.1 |    118.6 | 106.5      | 96.2       | 140/190/250 | 120/160/215 | bot                | 31.7 / 27.5 / 59.4         |
| m02-punkt-kontrolny    |        51.4 |     49.3 | 53.5       | 41.8       | 60/80/105   | 55/75/100   | model              | 26.0 / 8.0 / 15.3          |
| m03-list-przewozowy    |       148.8 |    146.8 | 203.1      | 161.3      | 165/225/295 | 165/220/295 | model              | 29.1 / 94.0 / 23.7         |
| m04-ladunek-klasy-k    |        86.4 |    106.3 | 418.3      | 423.6      | 95/130/175  | 120/160/465 | model, brąz z bota | 2.1 / 77.1 / 27.1          |
| m05-adiutant           |        46.4 |     46.0 | 49.9       | 41.6       | 55/70/95    | 55/70/95    | model              | 29.3 / 2.0 / 14.6          |
| m06-odlewnia           |        82.6 |     74.9 | 92.1       | 94.6       | 95/125/165  | 85/115/150  | model              | 27.4 / 5.0 / 42.5          |
| m07-nocny-dyzur        |        71.5 |     71.5 | 79.5       | 68.4       | 80/110/145  | 80/110/145  | model              | 38.7 / 13.5 / 19.3         |
| m08-kwarantanna        |        94.4 |     92.1 | 95.3       | 79.6       | 105/145/190 | 105/140/185 | model              | 27.8 / 35.0 / 29.3         |
| m09-brat               |       116.2 |    115.3 | 116.7      | 115.5      | 130/175/235 | 130/175/230 | model              | 26.9 / 63.5 / 24.9         |
| m10-archiwum           |        86.8 |     86.2 | 87.1       | 82.6       | 100/130/175 | 95/130/175  | model              | 24.5 / 45.0 / 16.8         |
| m11-nadajnik           |       237.4 |    237.4 | 271.4      | 235.5      | 265/355/475 | 265/355/475 | model              | 23.4 / 214.0 / 0.0         |
| m12-sluza              |        44.9 |     45.0 | 90.0       | 66.1       | 50/70/90    | 50/70/100   | model, brąz z bota | 35.0 / 10.0 / 0.0          |
| m13-kamerton           |       106.0 |    109.6 | 285.1      | 128.8      | 120/160/210 | 125/165/315 | model, brąz z bota | 24.3 / 56.5 / 28.8         |
| m14-palacz             |        80.5 |     87.1 | 98.8       | 89.4       | 90/120/160  | 100/130/175 | model              | 26.3 / 34.0 / 26.8         |
| m15-kamienna           |       210.7 |    210.7 | 287.1      | 281.6      | 235/315/420 | 235/315/420 | model              | 16.5 / 187.0 / 7.2         |
| m16-sala-monitorow     |        76.4 |     55.6 | 67.1       | 62.3       | 85/115/155  | 65/85/115   | model              | 27.6 / 28.0 / 0.0          |
| m17-przerwa-w-dostawie |        56.2 |     56.2 | 104.4      | 92.5       | 65/85/115   | 65/85/115   | model              | 41.3 / 8.5 / 6.3           |
| m18-strojenie          |        43.9 |     53.8 | 65.9       | 49.3       | 50/70/90    | 60/80/110   | model              | 28.2 / 1.0 / 24.6          |
| m19-pion               |       210.8 |    210.7 | 211.1      | 210.0      | 235/315/420 | 235/315/420 | model              | 198.8 / 7.0 / 4.9          |
| m20-cisza              |        61.5 |     61.2 | 90.0       | 75.1       | 70/95/125   | 70/95/125   | model              | 11.3 / 29.5 / 20.4         |

## m01-maszty

311.0 m: start → mast-1 → cp-po-maszcie-1 → mast-2 → helix → cp-po-helixie → mast-3 → cp-ewakuacja → exit.

Timery: mast-1 8.5 s, mast-2 8.5 s, mast-3 8.5 s, exit 2.0 s. Walka: patrol-wejscie 3.4 s, oslona-pierwszego 5.0 s, patrol-tunel 8.4 s, oslona-drugiego 9.9 s, patrol-rusztowania 8.4 s, patrol-plac 11.4 s, oslona-trzeciego 12.9 s. Omijalne (0 s): reinforce-mast-1, reinforce-mast-2, reinforce-mast-3. Podczas obrony lub transferu (0 dodatkowych s): —. Ruch podczas odliczania obejmuje 45.5 m kolejnych odcinków.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): mast-1 21.4/3.1/2.5, cp-po-maszcie-1 4.1/1.9/0.0, mast-2 23.9/8.6/2.5, helix 8.2/4.4/0.0, cp-po-helixie 1.7/0.0/0.0, mast-3 32.4/16.0/2.5, cp-ewakuacja 8.0/5.0/0.0, exit 6.6/4.9/2.0.

## m02-punkt-kontrolny

217.9 m: start → cp-bocznica → cp-plac → cell-1 → cell-2 → cp-zbiorka → cell-3 → executor → cp-ewakuacja → exit.

Timery: cell-1 2.0 s, cell-2 2.0 s, cell-3 2.0 s, exit 2.0 s. Walka: patrol-kordon 3.0 s, rampa 6.7 s, egzekutor 5.6 s. Omijalne (0 s): straz-cel, poscig-1, poscig-2, oslona-suwnicy, poscig-3. Podczas obrony lub transferu (0 dodatkowych s): —.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-bocznica 5.3/1.1/0.0, cp-plac 7.3/5.4/0.0, cell-1 3.8/3.8/2.0, cell-2 11.3/6.8/2.0, cp-zbiorka 3.8/3.7/0.0, cell-3 4.2/4.2/2.0, executor 11.4/11.4/0.0, cp-ewakuacja 2.3/2.3/0.0, exit 4.2/4.2/2.0.

## m03-list-przewozowy

243.8 m: start → cp-plac-celny → cp-przedpole → cp-magazyn → terminal → cp-dok → exit.

Timery: terminal 92.0 s, exit 2.0 s. Walka: patrol-nabrzeze 5.0 s, oslona-celna 8.3 s, posterunek-magazynu 10.5 s. Omijalne (0 s): pierwsza-zmiana, poscig. Podczas obrony lub transferu (0 dodatkowych s): transfer-1, transfer-2, transfer-3.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-plac-celny 23.0/7.9/0.0, cp-przedpole 35.6/27.9/0.0, cp-magazyn 19.3/15.0/0.0, terminal 104.0/16.4/90.0, cp-dok 17.3/11.5/0.0, exit 3.8/0.0/2.0.

Odchylenie 38%. Najdłuższy odcinek prowadzi do `terminal` i zajmuje 104.0 s, w tym 16.4 s z widocznym wrogiem i 90.0 s rosnącego postępu celu. Model całej misji przewiduje 29.1 s ruchu, 94.0 s timerów i 23.7 s blokujących walk.

## m04-ladunek-klasy-k

246.0 m: start → barricade → laser → switch-1 → cp-za-rogatka → carts → switch-2 → cp-przed-rozjazdem → executor → cp-tunel → payload → exit.

Timery: barricade 2.0 s, laser 2.0 s, switch-1 2.0 s, carts 2.0 s, switch-2 2.0 s, exit 2.0 s, payload 65.1 s. Walka: patrol 5.0 s, rogatka 6.9 s, wschodni 8.2 s, executor 7.1 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): —. Przejazd wagonu: 228 m przy 3.5 m/s; gracz musi pozostać w promieniu 9 m. Wspólny odcinek eskorty: 228.0 m. Wagon stoi przy wrogu w promieniu 22 m. Model przewiduje usunięcie fal sabotażystów. Odjazd z postojów zależy od celów: barricade, laser, switch-1, carts, switch-2, executor.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): barricade 18.1/5.5/2.0, laser 72.2/6.4/2.0, switch-1 13.9/0.8/2.0, cp-za-rogatka 4.1/0.0/0.0, carts 231.7/16.3/2.0, switch-2 22.2/1.4/2.0, cp-przed-rozjazdem 4.2/0.0/0.0, executor 17.8/12.8/0.0, cp-tunel 23.6/0.0/0.0, payload 7.7/0.0/0.0, exit 2.8/0.0/2.0.

Odchylenie 293%. Najdłuższy odcinek prowadzi do `carts` i zajmuje 231.7 s, w tym 16.3 s z widocznym wrogiem i 2.0 s rosnącego postępu celu. Model całej misji przewiduje 2.1 s ruchu, 77.1 s timerów i 27.1 s blokujących walk. Stany wagonu w całej próbie (s) — waitingPlayer 194.4, moving 65.1, contested 151.7, holding 4.5, arrived 2.8.

## m05-adiutant

245.6 m: start → estakada → suwnice → ladowisko → karta → exit.

Timery: exit 2.0 s. Walka: snajperzy 6.3 s, oslona-ladowiska 8.4 s. Omijalne (0 s): tylna-straz, tarcze-suwnic. Podczas obrony lub transferu (0 dodatkowych s): —. Dwie boczne trasy nad/pod grodzią: 0 s za straż i tarcze.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): estakada 10.4/2.3/0.0, suwnice 17.2/6.8/0.0, ladowisko 3.6/1.3/0.0, karta 15.7/10.9/0.0, exit 2.9/0.0/2.0.

## m06-odlewnia

229.4 m: start → cp-piece → cp-formowanie → cp-przedpokoj → cp-przed-arena → brandt → cp-po-brandcie → server → exit.

Timery: server 3.0 s, exit 2.0 s. Walka: patrol-sluza 5.0 s, piece 5.0 s, formowanie-front 8.5 s, formowanie-tyl 9.7 s, straz 6.7 s, brandt 7.8 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): —.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-piece 8.2/4.3/0.0, cp-formowanie 12.2/4.3/0.0, cp-przedpokoj 38.1/21.4/0.0, cp-przed-arena 7.9/4.7/0.0, brandt 16.5/10.1/0.0, cp-po-brandcie 1.1/0.0/0.0, server 4.9/0.0/3.0, exit 3.3/0.0/2.0.

Odchylenie 23%. Najdłuższy odcinek prowadzi do `cp-przedpokoj` i zajmuje 38.1 s, w tym 21.4 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 27.4 s ruchu, 5.0 s timerów i 42.5 s blokujących walk.

## m07-nocny-dyzur

324.5 m: start → cp-ulica → cp-kuchnia → krata → cp-pomost → cp-hala → cp-magazyn → kapsula → cp-serwerownia → serwer → cp-targ → cp-winda → exit.

Timery: krata 1.5 s, serwer 9.0 s, exit 3.0 s. Walka: poscig-targ-1 6.7 s, poscig-targ-2 6.1 s, blokada-windy 6.6 s. Omijalne (0 s): cisza-hala, cisza-magazyn, alarm-hala, wieza-magazynu, alarm-serwerownia. Podczas obrony lub transferu (0 dodatkowych s): czujnik-serwera.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-ulica 1.6/0.0/0.0, cp-kuchnia 2.6/0.0/0.0, krata 3.0/0.0/1.5, cp-pomost 0.8/0.0/0.0, cp-hala 5.7/0.0/0.0, cp-magazyn 7.0/2.0/0.0, kapsula 7.8/2.3/0.0, cp-serwerownia 1.4/0.0/0.0, serwer 11.8/3.2/8.0, cp-targ 2.2/1.6/0.0, cp-winda 32.1/31.9/0.0, exit 3.4/3.4/3.0.

## m08-kwarantanna

239.0 m: start → cp-skrzydlo-a → sluza-a → grupa-a → cp-skrzydlo-b → sluza-b → grupa-b → cp-dziedziniec → sluza-c → grupa-c → cp-winda → ewakuacja → exit.

Timery: sluza-a 2.0 s, sluza-b 2.0 s, sluza-c 2.0 s, ewakuacja 27.0 s, exit 2.0 s. Walka: kordon 4.5 s, oslona-a 8.3 s, oslona-b 8.3 s, oslona-c 8.3 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): ewakuacja-1, ewakuacja-2. Ruch podczas odliczania obejmuje 6.0 m kolejnych odcinków.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-skrzydlo-a 8.5/7.3/0.0, sluza-a 10.4/4.6/2.0, grupa-a 1.9/0.0/0.0, cp-skrzydlo-b 12.5/7.4/0.0, sluza-b 3.8/0.0/2.0, grupa-b 1.7/0.0/0.0, cp-dziedziniec 4.8/2.4/0.0, sluza-c 11.5/5.2/2.0, grupa-c 1.9/0.0/0.0, cp-winda 1.3/0.0/0.0, ewakuacja 32.9/11.4/25.0, exit 4.2/0.0/2.0.

## m09-brat

233.0 m: start → cp-kontrola → cp-pokaz → cp-przed-tymonem → tymon → opaska → cp-rampa → brama → exit.

Timery: opaska 1.5 s, brama 60.0 s, exit 2.0 s. Walka: kordon 5.0 s, kontrola 4.9 s, oslona 8.5 s, tymon 6.6 s. Omijalne (0 s): poscig. Podczas obrony lub transferu (0 dodatkowych s): obrona-1, obrona-2, obrona-3. Pojmanie przy 15% HP, liniowa część TTK. Ruch podczas odliczania obejmuje 8.0 m kolejnych odcinków.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-kontrola 6.7/2.6/0.0, cp-pokaz 6.7/2.4/0.0, cp-przed-tymonem 9.1/6.4/0.0, tymon 10.3/8.6/0.0, opaska 1.9/1.9/1.5, cp-rampa 9.4/9.4/0.0, brama 66.3/66.3/60.0, exit 6.3/6.3/2.0.

## m10-archiwum

239.3 m: start → cp-pasaz → cp-wieza → sluza → cp-archiwum → transfer → rdzen → cp-szyb → exit.

Timery: sluza 2.0 s, transfer 32.0 s, rdzen 8.0 s, exit 3.0 s. Walka: straz-archiwum 6.8 s, blokada-szybu 10.0 s. Omijalne (0 s): alarm-pasaz, poscig. Podczas obrony lub transferu (0 dodatkowych s): transfer-1, transfer-2. Ruch podczas odliczania obejmuje 34.2 m kolejnych odcinków.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-pasaz 2.3/0.0/0.0, cp-wieza 13.2/6.5/0.0, sluza 10.5/5.3/2.0, cp-archiwum 0.9/0.0/0.0, transfer 33.1/17.7/30.0, rdzen 8.9/0.0/3.0, cp-szyb 6.9/4.7/0.0, exit 11.2/10.3/3.0.

## m11-nadajnik

196.0 m: start → cp-przed-masztem → transmisja → cp-przed-placem → zejscie-kanal.

Timery: transmisja 212.0 s, zejscie-kanal 2.0 s. Walka: —. Omijalne (0 s): patrol, agregaty, gzyms, poscig. Podczas obrony lub transferu (0 dodatkowych s): zwiad, zachod, ostrzel, dwa-wezly, desant.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-przed-masztem 25.7/16.3/0.0, transmisja 217.5/88.1/212.4, cp-przed-placem 23.1/13.5/0.0, zejscie-kanal 5.0/0.0/2.0.

## m12-sluza

292.8 m: start → cp-start → cp-przed-a → schody-komora-a → grodz-1 → cp-po-pierwszej → osad-0 → osad-1 → cp-przed-b → schody-komora-b → wejście-kładka → cp-obudowa → zejście-kładka → grodz-2 → grodz-3 → cp-po-trzeciej → zamek → exit.

Timery: grodz-1 2.0 s, grodz-2 2.0 s, grodz-3 2.0 s, zamek 3.0 s, exit 1.0 s. Walka: —. Omijalne (0 s): inspekcja, straz, pompy, wiezyczki. Podczas obrony lub transferu (0 dodatkowych s): —.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): filtr-lewy 10.8/3.6/2.0, filtr-drugi 6.3/0.0/2.0, cp-start 6.4/0.0/0.0, cp-przed-a 12.8/7.1/0.0, schody-komora-a 0.4/0.0/0.0, grodz-1 9.0/3.5/2.0, cp-po-pierwszej 0.7/0.0/0.0, osad-0 0.6/0.0/0.0, osad-1 5.9/0.0/0.0, cp-przed-b 0.2/0.0/0.0, schody-komora-b 6.1/5.6/0.0, wejście-kładka 6.1/4.7/0.0, cp-obudowa 5.9/5.3/0.0, zejście-kładka 0.8/0.0/0.0, grodz-2 4.8/0.0/2.0, grodz-3 3.1/0.0/2.0, cp-po-trzeciej 0.8/0.0/0.0, zamek 5.3/0.0/3.0, exit 3.9/0.0/1.0.

Odchylenie 100%. Najdłuższy odcinek prowadzi do `cp-przed-a` i zajmuje 12.8 s, w tym 7.1 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 35.0 s ruchu, 10.0 s timerów i 0.0 s blokujących walk.

## m13-kamerton

203.6 m: start → cp-przed-wsch → skrzydlo-wsch → cp-przed-zach → skrzydlo-zach → cp-przed-pln → skrzydlo-pln → cp-przed-hala → lind → cp-po-walce → dokumenty → ewakuacja.

Timery: skrzydlo-wsch 17.5 s, skrzydlo-zach 17.5 s, skrzydlo-pln 17.5 s, dokumenty 3.0 s, ewakuacja 1.0 s. Walka: Magazyn 8.5 s, Lind 20.3 s. Omijalne (0 s): Galeria, Obstawa, Wieze, Wieza-wschodnia. Podczas obrony lub transferu (0 dodatkowych s): Wsch1, Wsch2, Zach1, Zach2, Pln1, Pln2.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-przed-wsch 33.3/31.6/0.0, skrzydlo-wsch 41.4/22.7/15.0, cp-przed-zach 4.6/0.0/0.0, skrzydlo-zach 23.7/9.4/15.0, cp-przed-pln 2.2/0.0/0.0, skrzydlo-pln 119.5/87.5/15.0, cp-przed-hala 4.6/0.0/0.0, lind 47.6/38.5/0.0, cp-po-walce 2.0/0.0/0.0, dokumenty 3.5/0.0/3.0, ewakuacja 2.8/0.0/1.0.

Odchylenie 160%. Najdłuższy odcinek prowadzi do `skrzydlo-pln` i zajmuje 119.5 s, w tym 87.5 s z widocznym wrogiem i 15.0 s rosnącego postępu celu. Model całej misji przewiduje 24.3 s ruchu, 56.5 s timerów i 28.8 s blokujących walk.

## m14-palacz

220.6 m: start → cp-przed-pompami → przekaznik-a → punkt-a → cp-przed-nastawnia → cp-przed-wezlem → przekaznik-b → dowodca → tablet → cp-po-walce → zejscie.

Timery: przekaznik-a 1.5 s, punkt-a 30.0 s, przekaznik-b 1.5 s, zejscie 1.0 s. Walka: zasadzka 16.3 s, dowodca 10.5 s. Omijalne (0 s): uliczka, obstawa, niedobitki. Podczas obrony lub transferu (0 dodatkowych s): przelot.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-przed-pompami 12.4/7.4/0.0, przekaznik-a 2.5/0.0/1.5, punkt-a 30.3/0.3/30.0, cp-przed-nastawnia 4.0/0.0/0.0, cp-przed-wezlem 6.2/6.0/0.0, przekaznik-b 3.5/3.5/1.5, dowodca 27.2/26.4/0.0, tablet 1.7/1.7/0.0, cp-po-walce 1.9/1.9/0.0, zejscie 9.0/8.1/1.0.

## m15-kamienna

138.2 m: start → antresola → lacznosc → magazyn → zastawka → szyb.

Timery: antresola 75.0 s, lacznosc 35.0 s, zastawka 72.0 s, szyb 1.0 s, zalanie 4.0 s. Walka: ekstrakcja 7.2 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): wylom, kladka, napor.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): schody-antresoli-0 6.6/1.3/0.0, schody-antresoli-1 6.4/1.4/0.0, schody-antresoli-2 0.1/0.0/0.0, schody-antresoli-3 1.7/0.1/0.0, antresola 64.9/0.0/64.9, przejście-0 1.6/0.9/0.0, przejście-1 6.8/4.5/0.0, przejście-2 0.5/0.0/0.0, przejście-3 8.5/4.7/0.0, przejście-4 3.3/3.2/0.0, lacznosc 35.2/0.5/35.0, magazyn 60.0/1.4/60.0, zastawka 72.0/0.0/0.0, powrót-0 0.8/0.0/0.0, powrót-1 0.8/0.3/0.0, powrót-2 7.8/0.9/0.0, powrót-3 0.4/0.0/0.0, powrót-4 2.0/0.0/0.0, powrót-5 2.6/0.0/0.0, powrót-6 3.0/0.0/0.0, szyb 2.2/0.0/1.0.

Odchylenie 36%. Najdłuższy odcinek prowadzi do `zastawka` i zajmuje 72.0 s, w tym 0.0 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 16.5 s ruchu, 187.0 s timerów i 7.2 s blokujących walk.

## m16-sala-monitorow

221.1 m: start → brama → cp-przed-hala → wlaz → cp-przed-korytarzem → korytarz → cp-przed-sala → sala → cp-marta → pobieranie → szyb.

Timery: brama 0.5 s, wlaz 1.5 s, pobieranie 25.0 s, szyb 1.0 s. Walka: —. Omijalne (0 s): kameryHali, wartownikHali, alarm-korytarz, alarm-korytarz-przedpole, kameraPrzedpola, wartaPrzedpola, wartaPolnocna. Podczas obrony lub transferu (0 dodatkowych s): ochrona-sali-1, ochrona-sali-2. Dogonienie prowadzącego: 212.1 m przy 8 m/s. Wyjścia grodzi służą do awaryjnego przestawienia NPC. Wspólny odcinek eskorty: 212.1 m.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): brama 2.9/0.0/0.5, cp-przed-hala 2.7/0.0/0.0, wlaz 11.1/5.8/1.5, cp-przed-korytarzem 6.2/1.5/0.0, korytarz 4.3/0.1/0.0, cp-przed-sala 3.9/0.7/0.0, sala 1.7/0.0/0.0, cp-marta 1.9/0.9/0.0, pobieranie 25.8/0.0/25.0, szyb 6.8/0.0/1.0.

Odchylenie 21%. Najdłuższy odcinek prowadzi do `pobieranie` i zajmuje 25.8 s, w tym 0.0 s z widocznym wrogiem i 25.0 s rosnącego postępu celu. Model całej misji przewiduje 27.6 s ruchu, 28.0 s timerów i 0.0 s blokujących walk.

## m17-przerwa-w-dostawie

346.1 m: start → huty → szyna-1 → bulwar → szyna-2 → tama → szyna-3 → szyb.

Timery: huty 2.5 s, bulwar 2.5 s, tama 2.5 s, szyb 1.0 s. Walka: huty-elita 2.1 s, bulwar-elita 2.1 s, tama-elita 2.1 s. Omijalne (0 s): huty-patrol, huty-obstawa, bulwar-patrol, bulwar-obstawa, tama-patrol, tama-obstawa. Podczas obrony lub transferu (0 dodatkowych s): —.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): huty 29.0/15.8/2.5, szyna-1 14.9/0.0/0.0, bulwar 26.1/14.8/2.6, szyna-2 6.6/0.4/0.0, tama 19.1/13.9/2.5, szyna-3 6.2/4.8/0.0, szyb 2.5/0.0/1.0.

Odchylenie 86%. Najdłuższy odcinek prowadzi do `huty` i zajmuje 29.0 s, w tym 15.8 s z widocznym wrogiem i 2.5 s rosnącego postępu celu. Model całej misji przewiduje 41.3 s ruchu, 8.5 s timerów i 6.3 s blokujących walk.

## m18-strojenie

234.6 m: start → cp-przed-targiem → targ → cp-przed-wezlem → wezel → cp-przed-placem → tymon → przekaznik → winda.

Timery: winda 1.0 s. Walka: wezel 21.7 s, tymon 1.9 s, przekaźnik 1.0 s. Omijalne (0 s): krag, pasaz, obstawa. Podczas obrony lub transferu (0 dodatkowych s): —. Dogonienie prowadzącego: 38.1 m przy 8 m/s. Wyjścia grodzi służą do awaryjnego przestawienia NPC. Wspólny odcinek eskorty: 38.1 m. Pojmanie przy 10% HP, liniowa część TTK. Obiekt neutralny (przekaźnik): 45 HP / 46.5 DPS blastera na bossach.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-przed-targiem 4.4/0.0/0.0, targ 0.9/0.0/0.0, cp-przed-wezlem 17.0/9.9/0.0, wezel 23.0/18.9/0.0, podejście-0 0.6/0.0/0.0, podejście-1 0.4/0.0/0.0, podejście-2 0.7/0.0/0.0, cp-przed-placem 3.2/0.0/0.0, tymon 1.2/1.1/0.0, przekaznik 1.3/1.3/0.0, winda 13.2/5.2/1.0.

Odchylenie 23%. Najdłuższy odcinek prowadzi do `wezel` i zajmuje 23.0 s, w tym 18.9 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 28.2 s ruchu, 1.0 s timerów i 24.6 s blokujących walk.

## m19-pion

116.0 m: start → kod-1 → jazda-1 → kod-2 → jazda-2 → kratownica → kod-3 → jazda-3 → cp-przed-sluza → sluza → wejscie.

Timery: kod-1 1.5 s, kod-2 1.5 s, kod-3 1.5 s, sluza 2.0 s, wejscie 0.5 s. Walka: straz 4.9 s. Omijalne (0 s): mijanka1p30, mijanka1p60, wieze, mijanka2p35, mijanka3p50. Podczas obrony lub transferu (0 dodatkowych s): —. Windy 185.0 s z zerwaniem hamulca.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): kod-1 2.2/0.0/1.5, jazda-1 60.0/7.2/0.0, kod-2 5.2/0.0/1.5, jazda-2 55.0/19.1/0.0, kratownica 4.5/0.0/0.0, kod-3 2.2/0.0/1.5, jazda-3 70.0/5.0/0.0, cp-przed-sluza 9.4/6.3/0.0, sluza 2.1/0.0/2.0, wejscie 0.5/0.0/0.5.

## m20-cisza

94.8 m: start → cp-hala → obrona → nosnik → transfer → rdzen → transmisja.

Timery: nosnik 1.5 s, transfer 28.0 s. Walka: obstawa 10.1 s, rdzeń 10.3 s. Omijalne (0 s): anteny, bufor, galeria, szyny. Podczas obrony lub transferu (0 dodatkowych s): port, desant. Obiekt neutralny (rdzeń): 480 HP / 46.5 DPS blastera na bossach.

Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): cp-hala 33.2/24.6/0.0, obrona 18.4/15.6/0.0, nosnik 1.7/0.0/1.5, transfer 28.4/28.4/28.0, rdzen 6.4/6.4/0.0, transmisja 1.9/0.0/0.0.

Odchylenie 47%. Najdłuższy odcinek prowadzi do `cp-hala` i zajmuje 33.2 s, w tym 24.6 s z widocznym wrogiem i 0.0 s rosnącego postępu celu. Model całej misji przewiduje 11.3 s ruchu, 29.5 s timerów i 20.4 s blokujących walk.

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
