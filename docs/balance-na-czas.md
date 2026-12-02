# Kalibracja prób „Na czas”

Model sumuje ruch, obowiązkowe timery i najszybsze czyszczenie blokujących spotkań spośród Ostrza, Mocy i Strzelca. Czas ruchu mnożymy przez 1,15: kontrola M12 pokazała, że automat biegł o 30% wolniej od modelu, a sprawny gracz traci na zakrętach mniej. Złoto wynosi 110% modelu. Srebro i brąz wynoszą 135% i 180% niezaokrąglonego złota. Każdy próg zaokrąglamy w górę do 5 s.

Średnia prędkość wynosi 9.63 m/s. Porównujemy pełny cykl sprint/regeneracja w marszu z cyklem marsz/doskok, z kosztem staminy, opóźnieniem i odnowieniem. Model stosuje zwycięską średnią także na krótkich odcinkach. Odprawa, radio przy wyjściu, opcjonalne interakcje i limity porażki dodają 0 s.

Kolejność z objectiveOrder jest sprawdzana względem unlockAfter. W obrębie odcinka między celami punkty kontrolne i strefy radia trafiają w miejsce najmniejszego wydłużenia łamanej. Sygnały odrodzenia podczas obrony dodają 0 m. Odcinek bez opisanej drogi w poziomie bez znaczników ma mnożnik 1,25. Punkty modelują trasę orientacyjną, bez rekonstrukcji kolizji, utraty prędkości na zakręcie i resetów. Czasy zapalników liczymy przy celu. Walka wewnątrz obrony dodaje 0 s.

W M16 i M18 odległości pochodzą z grafu ArenaNavigation używanego przez eskortę. NPC idzie do stanowiska i wyjścia. Kraty wymagające pominiętego celu opcjonalnego są zamknięte. Scenariusz zakłada 0 alarmów opcjonalnych. W M12 droga na podwyższone stanowiska biegnie po schodach i kładce z geometrii poziomu. W M11 zakładamy trzy czynne węzły i 0 napraw.

| Misja                  | Przed Z/S/B | Po Z/S/B    | Trasa / timery / walka (s) | Model (s) |
| ---------------------- | ----------- | ----------- | -------------------------- | --------: |
| m01-maszty             | 150/195/255 | 140/190/250 | 37.1 / 27.5 / 60.5         |     125.1 |
| m02-punkt-kontrolny    | 145/190/250 | 60/80/105   | 26.0 / 8.0 / 17.4          |      51.4 |
| m03-list-przewozowy    | 200/260/340 | 165/225/295 | 29.1 / 94.0 / 25.7         |     148.8 |
| m04-ladunek-klasy-k    | 260/340/445 | 95/130/175  | 2.1 / 77.1 / 7.1           |      86.4 |
| m05-adiutant           | 125/165/215 | 55/70/95    | 29.3 / 2.0 / 15.0          |      46.4 |
| m06-odlewnia           | 155/205/265 | 95/125/165  | 27.4 / 5.0 / 50.2          |      82.6 |
| m07-nocny-dyzur        | 185/245/315 | 80/110/145  | 38.7 / 13.5 / 19.3         |      71.5 |
| m08-kwarantanna        | 170/225/290 | 105/145/190 | 28.5 / 35.0 / 30.9         |      94.4 |
| m09-brat               | 210/275/360 | 130/175/235 | 27.8 / 63.5 / 24.9         |     116.2 |
| m10-archiwum           | 165/215/285 | 100/130/175 | 28.6 / 45.0 / 13.2         |      86.8 |
| m11-nadajnik           | 325/425/555 | 265/355/475 | 23.4 / 214.0 / 0.0         |     237.4 |
| m12-sluza              | 145/190/250 | 50/70/90    | 34.9 / 10.0 / 0.0          |      44.9 |
| m13-kamerton           | 205/270/350 | 120/160/210 | 24.3 / 56.5 / 25.2         |     106.0 |
| m14-palacz             | 185/245/315 | 90/120/160  | 26.3 / 34.0 / 20.1         |      80.5 |
| m15-kamienna           | 265/345/455 | 235/315/420 | 16.5 / 187.0 / 7.2         |     210.7 |
| m16-sala-monitorow     | 185/245/315 | 85/115/155  | 0.8 / 75.6 / 0.0           |      76.4 |
| m17-przerwa-w-dostawie | 165/215/285 | 65/85/115   | 41.3 / 8.5 / 6.3           |      56.2 |
| m18-strojenie          | 145/190/250 | 50/70/90    | 23.5 / 9.5 / 11.0          |      43.9 |
| m19-pion               | 150/195/255 | 235/315/420 | 198.8 / 7.0 / 5.0          |     210.8 |
| m20-cisza              | 180/235/310 | 70/95/125   | 11.3 / 29.5 / 20.7         |      61.5 |

## m01-maszty

311.0 m: start → mast-1 → cp-po-maszcie-1 → mast-2 → helix → cp-po-helixie → mast-3 → cp-ewakuacja → exit.

Timery: mast-1 8.5 s, mast-2 8.5 s, mast-3 8.5 s, exit 2.0 s. Walka: patrol-wejscie 3.4 s, oslona-pierwszego 6.1 s, patrol-tunel 8.4 s, oslona-drugiego 9.9 s, patrol-rusztowania 8.4 s, patrol-plac 11.4 s, oslona-trzeciego 12.9 s. Omijalne (0 s): reinforce-mast-1, reinforce-mast-2, reinforce-mast-3. Podczas obrony lub transferu (0 dodatkowych s): —.

## m02-punkt-kontrolny

217.9 m: start → cp-bocznica → cp-plac → cell-1 → cell-2 → cp-zbiorka → cell-3 → executor → cp-ewakuacja → exit.

Timery: cell-1 2.0 s, cell-2 2.0 s, cell-3 2.0 s, exit 2.0 s. Walka: patrol-kordon 5.0 s, rampa 6.9 s, egzekutor 5.6 s. Omijalne (0 s): straz-cel, poscig-1, poscig-2, oslona-suwnicy, poscig-3. Podczas obrony lub transferu (0 dodatkowych s): —.

## m03-list-przewozowy

243.8 m: start → cp-plac-celny → cp-przedpole → cp-magazyn → terminal → cp-dok → exit.

Timery: terminal 92.0 s, exit 2.0 s. Walka: patrol-nabrzeze 6.9 s, oslona-celna 8.3 s, posterunek-magazynu 10.5 s. Omijalne (0 s): pierwsza-zmiana, poscig. Podczas obrony lub transferu (0 dodatkowych s): transfer-1, transfer-2, transfer-3.

## m04-ladunek-klasy-k

246.0 m: start → barricade → laser → switch-1 → cp-za-rogatka → carts → switch-2 → cp-przed-rozjazdem → executor → cp-tunel → payload → exit.

Timery: barricade 2.0 s, laser 2.0 s, switch-1 2.0 s, carts 2.0 s, switch-2 2.0 s, exit 2.0 s, payload 65.1 s. Walka: executor 7.1 s. Omijalne (0 s): patrol, rogatka, wschodni. Podczas obrony lub transferu (0 dodatkowych s): —. Wspólny marsz/jazda 228.0 m w timerze eskorty; bez zatrzymań NPC.

## m05-adiutant

245.6 m: start → estakada → suwnice → ladowisko → karta → exit.

Timery: exit 2.0 s. Walka: snajperzy 6.3 s, oslona-ladowiska 8.8 s. Omijalne (0 s): tylna-straz, tarcze-suwnic. Podczas obrony lub transferu (0 dodatkowych s): —. Dwie boczne trasy nad/pod grodzią: 0 s za straż i tarcze.

## m06-odlewnia

229.4 m: start → cp-piece → cp-formowanie → cp-przedpokoj → cp-przed-arena → brandt → cp-po-brandcie → server → exit.

Timery: server 3.0 s, exit 2.0 s. Walka: patrol-sluza 6.9 s, piece 10.3 s, formowanie-front 8.5 s, formowanie-tyl 10.1 s, straz 6.7 s, brandt 7.8 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): —.

## m07-nocny-dyzur

324.5 m: start → cp-ulica → cp-kuchnia → krata → cp-pomost → cp-hala → cp-magazyn → kapsula → cp-serwerownia → serwer → cp-targ → cp-winda → exit.

Timery: krata 1.5 s, serwer 9.0 s, exit 3.0 s. Walka: poscig-targ-1 6.7 s, poscig-targ-2 6.1 s, blokada-windy 6.6 s. Omijalne (0 s): cisza-hala, cisza-magazyn, alarm-hala, wieza-magazynu, alarm-serwerownia. Podczas obrony lub transferu (0 dodatkowych s): czujnik-serwera.

## m08-kwarantanna

239.0 m: start → cp-skrzydlo-a → sluza-a → grupa-a → cp-skrzydlo-b → sluza-b → grupa-b → cp-dziedziniec → sluza-c → grupa-c → cp-winda → ewakuacja → exit.

Timery: sluza-a 2.0 s, sluza-b 2.0 s, sluza-c 2.0 s, ewakuacja 27.0 s, exit 2.0 s. Walka: kordon 5.0 s, oslona-a 8.8 s, oslona-b 8.8 s, oslona-c 8.4 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): ewakuacja-1, ewakuacja-2.

## m09-brat

233.0 m: start → cp-kontrola → cp-pokaz → cp-przed-tymonem → tymon → opaska → cp-rampa → brama → exit.

Timery: opaska 1.5 s, brama 60.0 s, exit 2.0 s. Walka: kordon 5.0 s, kontrola 6.5 s, oslona 6.9 s, tymon 6.6 s. Omijalne (0 s): poscig. Podczas obrony lub transferu (0 dodatkowych s): obrona-1, obrona-2, obrona-3. Pojmanie przy 15% HP, liniowa część TTK.

## m10-archiwum

239.3 m: start → cp-pasaz → cp-wieza → sluza → cp-archiwum → transfer → rdzen → cp-szyb → exit.

Timery: sluza 2.0 s, transfer 32.0 s, rdzen 8.0 s, exit 3.0 s. Walka: straz-archiwum 6.8 s, blokada-szybu 6.5 s. Omijalne (0 s): alarm-pasaz, poscig. Podczas obrony lub transferu (0 dodatkowych s): transfer-1, transfer-2.

## m11-nadajnik

196.0 m: start → cp-przed-masztem → transmisja → cp-przed-placem → zejscie-kanal.

Timery: transmisja 212.0 s, zejscie-kanal 2.0 s. Walka: —. Omijalne (0 s): patrol, agregaty, gzyms, poscig. Podczas obrony lub transferu (0 dodatkowych s): zwiad, zachod, ostrzel, dwa-wezly, desant.

## m12-sluza

292.4 m: start → cp-start → cp-przed-a → schody-komora-a → grodz-1 → cp-po-pierwszej → cp-przed-b → schody-komora-b → wejście-kładka → cp-obudowa → zejście-kładka → grodz-2 → grodz-3 → cp-po-trzeciej → zamek → exit.

Timery: grodz-1 2.0 s, grodz-2 2.0 s, grodz-3 2.0 s, zamek 3.0 s, exit 1.0 s. Walka: —. Omijalne (0 s): inspekcja, straz, pompy, wiezyczki. Podczas obrony lub transferu (0 dodatkowych s): —.

## m13-kamerton

203.6 m: start → cp-przed-wsch → skrzydlo-wsch → cp-przed-zach → skrzydlo-zach → cp-przed-pln → skrzydlo-pln → cp-przed-hala → lind → cp-po-walce → dokumenty → ewakuacja.

Timery: skrzydlo-wsch 17.5 s, skrzydlo-zach 17.5 s, skrzydlo-pln 17.5 s, dokumenty 3.0 s, ewakuacja 1.0 s. Walka: Magazyn 5.0 s, Lind 20.3 s. Omijalne (0 s): Galeria, Obstawa, Wieze, Wieza-wschodnia. Podczas obrony lub transferu (0 dodatkowych s): Wsch1, Wsch2, Zach1, Zach2, Pln1, Pln2.

## m14-palacz

220.6 m: start → cp-przed-pompami → przekaznik-a → punkt-a → cp-przed-nastawnia → cp-przed-wezlem → przekaznik-b → dowodca → tablet → cp-po-walce → zejscie.

Timery: przekaznik-a 1.5 s, punkt-a 30.0 s, przekaznik-b 1.5 s, zejscie 1.0 s. Walka: zasadzka 9.1 s, dowodca 11.1 s. Omijalne (0 s): uliczka, obstawa, niedobitki. Podczas obrony lub transferu (0 dodatkowych s): przelot.

## m15-kamienna

138.2 m: start → antresola → lacznosc → magazyn → zastawka → szyb.

Timery: antresola 75.0 s, lacznosc 35.0 s, zastawka 72.0 s, szyb 1.0 s, zalanie 4.0 s. Walka: ekstrakcja 7.2 s. Omijalne (0 s): —. Podczas obrony lub transferu (0 dodatkowych s): wylom, kladka, napor.

## m16-sala-monitorow

221.1 m: start → brama → cp-przed-hala → wlaz → cp-przed-korytarzem → korytarz → cp-przed-sala → sala → cp-marta → pobieranie → szyb.

Timery: brama 0.5 s, wlaz 1.5 s, pobieranie 25.0 s, szyb 1.0 s, bajt 47.6 s. Walka: —. Omijalne (0 s): kameryHali, wartownikHali, alarm-korytarz, alarm-korytarz-przedpole, kameraPrzedpola, wartaPrzedpola, wartaPolnocna. Podczas obrony lub transferu (0 dodatkowych s): ochrona-sali-1, ochrona-sali-2. Wspólny marsz/jazda 214.4 m w timerze eskorty; bez zatrzymań NPC.

## m17-przerwa-w-dostawie

346.1 m: start → huty → szyna-1 → bulwar → szyna-2 → tama → szyna-3 → szyb.

Timery: huty 2.5 s, bulwar 2.5 s, tama 2.5 s, szyb 1.0 s. Walka: huty-elita 2.1 s, bulwar-elita 2.1 s, tama-elita 2.1 s. Omijalne (0 s): huty-patrol, huty-obstawa, bulwar-patrol, bulwar-obstawa, tama-patrol, tama-obstawa. Podczas obrony lub transferu (0 dodatkowych s): —.

## m18-strojenie

234.6 m: start → cp-przed-targiem → targ → cp-przed-wezlem → wezel → cp-przed-placem → tymon → przekaznik → winda.

Timery: winda 1.0 s, tymon 8.5 s. Walka: wezel 8.1 s, tymon 1.9 s, przekaźnik 1.0 s. Omijalne (0 s): krag, pasaz, obstawa. Podczas obrony lub transferu (0 dodatkowych s): —. Wspólny marsz/jazda 38.1 m w timerze eskorty; bez zatrzymań NPC. Pojmanie przy 10% HP, liniowa część TTK. Obiekt neutralny (przekaźnik): 45 HP / 45.2 DPS blastera na bossach.

## m19-pion

116.0 m: start → kod-1 → jazda-1 → kod-2 → jazda-2 → kratownica → kod-3 → jazda-3 → cp-przed-sluza → sluza → wejscie.

Timery: kod-1 1.5 s, kod-2 1.5 s, kod-3 1.5 s, sluza 2.0 s, wejscie 0.5 s. Walka: straz 5.0 s. Omijalne (0 s): mijanka1p30, mijanka1p60, wieze, mijanka2p35, mijanka3p50. Podczas obrony lub transferu (0 dodatkowych s): —. Windy 185.0 s z zerwaniem hamulca.

## m20-cisza

94.8 m: start → cp-hala → obrona → nosnik → transfer → rdzen → transmisja.

Timery: nosnik 1.5 s, transfer 28.0 s. Walka: obstawa 10.1 s, rdzeń 10.6 s. Omijalne (0 s): anteny, bufor, galeria, szyny. Podczas obrony lub transferu (0 dodatkowych s): port, desant. Obiekt neutralny (rdzeń): 480 HP / 45.2 DPS blastera na bossach.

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
