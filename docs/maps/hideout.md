# Kryjówka Iskry — „Węzeł Kamienna”

## Stan obecny (XII 2026)

Kryjówka jest zalaną stacją metra, w której mieszka Iskra: mokra posadzka, ciemne sklepienie, ogniska i kolorowe lampy, w których
widać tylko to, co ważne. Każda sala ma własną barwę i własny powód, żeby do niej zajrzeć. Plan przebudowy i dziennik prac:
`docs/maps/hideout-noir-plan.md`. Postacie i dialogi: `docs/maps/hideout-dialogi.md`. System: `docs/systems/hub.md`.

Osie: +X wschód, +Z południe. Perony y 0, dno kanału −1,6, antresola, galeria i kładka 5,5.

| Miejsce                     | Zakres (x; z)             | Barwa                    | Po co tam iść                                                        |
| --------------------------- | ------------------------- | ------------------------ | -------------------------------------------------------------------- |
| Kuźnia                      | −50…−34; ±9               | bursztyn, fiolet, błękit | start; warsztat, ekwipunek, rozbudowa, talenty; Mira i Wolan         |
| Śluza trofeów               | −34…−28                   | ciepła biel              | trofea po drodze do hali                                             |
| Mostek                      | −28…−25                   | —                        | przejście nad kanałem między peronami                                |
| Peron 1 (północ)            | −28…28; −13…−7            | bursztyn                 | tablica misji i Szron, ognisko, domy z kontenerów, poligon z Witkiem |
| Kanał                       | −28…34; −6…6              | błękit                   | zalane tory, skład metra, dwa zejścia do wody, portal wschodni       |
| Peron 2 (południe)          | −28…28; 7…13              | zieleń, fiolet           | targ Marka, stragany, dzieci, kasa; zach. poczta, wsch. szkoła       |
| Bar „Ostatni Kurs”          | −13…4; −23…−14            | bursztyn                 | Hela i ramen, Rudy, szafa grająca, bilard, klaser legend, Tomasz     |
| Serwerownia i radio         | −2…12; 14…22              | fiolet, zieleń           | Bajt i Lena na antenie                                               |
| Pompy                       | 18…27; 14…22              | bursztyn, błękit         | Iga; prąd i woda całej stacji                                        |
| Ściana zaginionych          | −24…−18; 14…19            | ciepła biel              | zdjęcia, świece, pamiątki                                            |
| Czerpnia                    | −32…−24,6; 14,4…20,8      | fiolet, bursztyn         | stacja REZONANS: Seweryn, spelle, krople w szybie, struny            |
| Magazyn                     | −28…−15; −23…−14          | bursztyn, błękit         | zapasy stacji, zbrojownia za kratą, Rygiel z karabinem, stan zapasów |
| Sypialnia                   | 6,4…22,4; −23…−14         | fiolet, bursztyn         | prycze, piecyk, śpiący ludzie, drzemka i kanapa                      |
| Antresola                   | 4…24; −13…−8 (y 5,5)      | fiolet                   | łóżka, grządki, kuchenka, Zofia pod spodem                           |
| Kładka i galeria południowa | 5…7 i 3…11; 10…13 (y 5,5) | bursztyn                 | widok na całą halę, fotel z lampą, drugie schody                     |

Przejścia tworzą pętle: P1 → schody → antresola → kładka → galeria → schody → P2 → mostek → P1. Z kanału wychodzi się zejściami przy
x 24…27 (północ) i −20…−17 (południe).

Zrzuty: `node tools/screens/hideoutShots.mjs <katalog> fpp [regex] [none|all]` (58 kadrów z oczu gracza; ostatni
argument to stan kampanii), portrety: `node tools/screens/hideoutPortraits.mjs`. Zmienne: `SHOT_UPGRADES=all` (sale rozbudowy, kadry 60–69),
`SHOT_SHIFT=night|dawn`, `SHOT_PORT`, `SHOT_WORKERS`.

### Wyjątki `map:qa`

`npm run map:qa -- hideout`: 0 błędów i 0 ostrzeżeń. Świadome wyjątki (wnętrze wagonu Tea, pamiątki w kąciku Kuriera, części wielkiej
latarni, świetlik w sklepieniu, zejście pod wodę) mają regułę i powód w `tools/hub/kamienna/_audit.mjs`; generator wpisuje je do
`auditIgnore` układu i przerywa pracę, gdy wyjątek w nic nie trafia. Odcinek krawędzi peronu przy mostku ma `walkable`, żeby audyt
liczył perony i sale do grywalnej podłogi.

### Skrzydło zachodnie (24 XII 2026)

Za zachodnią bramą Kuźni: 6 sal rozbudowy, generator `tools/hub/kamienna/_wing.mjs`, opis w `docs/systems/hub.md` („Rozbudowa i skrzydło zachodnie”). Bez zakupów skrzydła nie widać. Sale obejrzano na zrzutach (`SHOT_UPGRADES=all`); ręczna gra jeszcze przed nami.

### Magazyn i sypialnia (24 XII 2026)

Obie sale leżą za północną ścianą peronu 1 i są dostępne od początku. Generator: `_store.mjs`, `_dorm.mjs`, `_guards.mjs`; zasady i straż:
`docs/systems/hub.md` („Magazyn, sypialnia i straż”).

- **Magazyn 13 × 9 m, wysokość 3,8 m:** wejście z czarno-bursztynową ościeżą obok tablicy misji. Pierwszy kadr: strażnik przed kratą zbrojowni
  i zielony ekran zapasów. Dalej zatoki 1–4 w błękicie, beczki z wodą, regały z częściami i ściana słoików.
- **Sypialnia 16 × 9 m, wysokość 3,3 m:** wejście pod fioletowym szyldem, na osi piecyk z fotelem. Zachodnia część to 8 prycz w dwóch
  rzędach z zasłonami, wschodnia — kanapa, stół, szafki i umywalki.
- **Rzeczy przeniesione z hali, żeby zrobić drzwi:** wentylator i łóżko polowe przy poligonie, paleta i wózek narzędziowy przy tablicy misji.
- **Limity pilnowane testami:** 76 świateł układu na każdym etapie kampanii (pula rysuje 8 naraz, w jednym miejscu dociera ich najwyżej 36) i 41 NPC bez rozbudowy.

### Czerpnia (24 XII 2026)

Dawny szyb powietrza za zachodnią ścianą sali zaginionych, generator `_mentor.mjs`. Drogę wskazują strzałka „← STROICIEL” przy wejściu do sali
i szyld nad granatową kotarą. W środku 7,4 × 6,4 m, wysokość 3,3 m, pośrodku szyb do 8,6 m z kratą i niebieskim światłem.

- **Pośrodku:** krąg z kredy ze śladami stóp, widelec stroikowy na linie i deszcz, który nie spada.
- **Południe:** warsztat z 17 kamertonami (stacja). **Wschód:** struny w ramie, lustro, herbata i skrzynka dla gościa pod lampionem.
- **Zachód:** zdrapany znak Kręgu na wprost wejścia, pod nim pianino. **Północ:** posłanie, książki, płaszcz, kreski liczące próby.
- Magenta tylko w poświacie kamertonów i fali po zakupie; znak na ścianie jest fioletowy i matowy.
- W M15 czerpnia jest zaryglowana od środka: `buildM15.mjs` zostawia kotarę i płytę w drzwiach, bez wnętrza.
- **Tego samego dnia:** sala zaginionych świeci od świec, a lampa tylko pomaga; doszedł kurz w jej świetle i ciche trzaskanie knotów.
  Kanał paruje w dwóch miejscach, a przecieki ze stropu słychać tam, gdzie widać krople. Skrytki poczty wyszły zza wieszaka przy
  bramkach na ścianę kuriera, a lampion na dachu składu dostał wysięgnik.

**Miejsce na rozbudowę:** na zachód od x −32,4 (przy z > 13,9) i na południe od z 21,2 nie ma nic. Skrzydło rozbudowy zajmuje x −70…−15,
z −23,5…9,4, więc korytarz z czerpni może iść tylko na południowy zachód. Nowa sala potrzebuje własnego lica ściany i wpisu
`room(…)` z `parent`, bo ściana sąsiada znika razem z jego wnętrzem. Południowy zachód zajmuje od 25 XII Kamienna Dolna (y −4,8).

### Kamienna Dolna (25 XII 2026)

Druga, nigdy nieotwarta stacja pod Kuźnią: Kurogane kupiło linię i skreśliło ją z planów, więc nie ma jej na żadnej mapie miasta.
Mieszka tu i pracuje reszta Iskry. Gracz widzi ją od pierwszej sekundy: południowa ściana Kuźni ma otwartą bramę i rząd okien,
a za nimi taras i hala na pięćdziesiąt metrów w głąb, z tłumem, sztandarami i mapą miasta na końcu.

Podłoga dolnej hali y −4,8, taras y 0, sklepienie tubingowe z wierzchołkiem y 8,9. Oś hali x −47,2 to jednocześnie oś bramy,
schodów i mapy: z każdego miejsca wiadomo, gdzie jest góra, a gdzie sztab. Generator: `_dolna.mjs` (bryły, meble, etapy), `_crowd.mjs` (tłum).

```
            x −60,2                −49,9 −44,5                −34,2
   z 0   ···············  K U Ź N I A  ·  start (−47,5; 0)  ···│ śluza (−34…−28) → hala stacji
   z 5   ······················································│··· wejście na SCHODY KURIERÓW (x −31…−29,2)
   z 9,8 ─────────────────────┤ BRAMA ├──[okno]─[okno]─[okno]──┤         │ bieg w dół pod posadzką
         │ balkon        T A R A S  (y 0)            balkon    │         │
   z 13,8├──────barierka────┤ schody ├────barierka─────────────┤◄────────┘ korytarz z 13,5–15,5 (y −4,8)
         │ pod tarasem:     │  w dół │   pod tarasem:          │
         │ KUCHNIA, stoły   │        │   PRALNIA               │
   z 22  │                  └────────┘      LISTA OBECNYCH     │
         │ tor  │ prze-  │    aleja   │  OBÓZ (z 24–40):       ├──► SZPITAL POLOWY z 25–37
         │ skład│ ładunek│    tłumu   │  namioty, prycze,      │    x −33,8…−21, drzwi z 33,2–35,6
         │ pan- │ skrzyń │  (napisy na│  dzieci, ognisko       │
   z 39  │ cerny│        │  podłodze) │                        ├──► DRUKARNIA I NADAJNIK z 39–49
         │ „Iskra”                                             │    x −33,8…−22,4, drzwi z 42,9–45,3
         │      │   P L A C  Ć W I C Z E Ń   (z 40,6–51,6)     │
   z 51  │ czoło├──────────── mównica Żubra ───────────────────┤
         │ tune-│  S Z T A B (podest +0,4): makieta, radio-    ├──► ZBROJOWNIA z 51–62
         │ lu   │  stacje, tablica operacji                    │    x −33,8…−22,4, drzwi z 55,3–57,7
   z 63,8└──────┴────────── MAPA MIASTA ───────┤ WYJŚCIE ├─────┘
```

| Przestrzeń            | Zakres (x; z), y               | Barwa                    | Funkcja i znak rozpoznawczy                                             |
| --------------------- | ------------------------------ | ------------------------ | ----------------------------------------------------------------------- |
| Taras i hala          | −60,2…−34,2; 9,8…63,8, −4,8    | chłodny błękit, bursztyn | obóz, kuchnia, przeładunek, plac ćwiczeń, skład pancerny, sztab w głębi |
| Sztab (podest w hali) | −54,8…−38; 52,8…63,8, −4,4     | bursztyn, błękit         | mapa z sukcesami gracza, makieta, radiostacje, tablica operacji         |
| Szpital polowy        | −33,8…−21; 25…37               | ciepła biel, zieleń      | łóżka, kolejność przyjęć, nosze, kotara sali operacyjnej                |
| Drukarnia i nadajnik  | −33,8…−22,4; 39…49             | bursztyn, fiolet         | maszyna drukarska, ulotki na sznurach, studio radia Iskry               |
| Zbrojownia            | −33,8…−22,4; 51…62             | błękit, biel             | stojaki, zdobyczny dron na stole Kani, tarcza z godłem Kurogane         |
| Schody kurierów       | −31…−29,2; 5…15,5 (y 0 → −4,8) | zieleń                   | skrót: hala → korytarz → schody → śluza, trzy kroki od peronów          |

**Orientacja.** Stacje używane co run zostały na górze, w Kuźni i przy śluzie. Dolna jest dla chętnych: nad bramą neon „KAMIENNA DOLNA”,
na posadzce strzałki do sal, nad drzwiami szyldy, a z powrotem prowadzą „KUŹNIA ↑” nad schodami i „ŚLUZA I PERONY ↑” nad schodami kurierów.
Plan stacji (M) ma dziewięć nowych stref.

**Rozwój.** Jedna liczba rządzi wszystkim: stan osobowy ruchu, liczony z poziomu gracza, poziomu kryjówki i ukończonych misji
(`src/world/hubMovement.ts`, wagi i progi w `src/data/hub/movement.json`). Kawałki nakładki `expansion.json` i wpisy tłumu mają warunek
`strength` / `from`. Liczba świeci na tablicy „JEST NAS …” na wprost bramy, więc gracz widzi, że to jego robota.

| Gracz (przykład)                 | Stan osobowy | Etap | Tłum w Dolnej | Co dochodzi                                                                    |
| -------------------------------- | ------------ | ---- | ------------- | ------------------------------------------------------------------------------ |
| poziom 1, początek               | 60           | 1    | 50            | dwa namioty i zwinięte płótna, miejsca wyrysowane na podłodze, pierwszy szereg |
| poziom 10, kryjówka 3, 7–8 misji | ok. 160      | 3    | 97            | girlandy, dron zwiadowczy pod sklepieniem, pancerze na ścianie, kolejki        |
| poziom 20, kryjówka 6, 16 misji  | ok. 276      | 4    | 170           | pełne stoły, szereg ćwiczących, kolejne zdobycze, wielkie sztandary sztabu     |
| poziom 30, kryjówka 10, 20 misji | 384          | 5    | 218           | tłum na całej alei, neon „KAMIENNA STOI”, lampiony, wszystkie znaki na mapie   |

Do tego dwanaście osób z imieniem (`LEADERS`), obecnych zawsze, i ślady do obejrzenia (`TRACES`).

**Miejsca, które czekają.** Pusta podłoga na początku gry ma być obietnicą, a nie brakiem. Tam, gdzie później staną namioty, stoły, łóżka
i drugi szereg, leżą napisy i obrysy farbą („tu stanie stół”). Rysuje je `DOLNA_WAITING` warunkiem `when.strengthBelow`: znikają dokładnie
wtedy, gdy pojawia się właściwa rzecz. Etapy wyżej dokładają sznury żarówek pod sklepieniem (5, 8, 13, 19 i 26 sznurów).

**Tłum.** Reszta to figury z `src/data/hub/crowd.json`: jeden szkielet wypalony do tekstury kości i instancje na karcie graficznej,
każda z własnym strojem, odcieniem i fazą ruchu. Generator przerywa pracę, gdy ktoś stoi w meblu, trasa przechodzi przez człowieka
albo dwie te same sylwetki są bliżej niż 3 m. Szczegóły: `docs/systems/hub.md` („Ruch i tłum”).

**Mebel z wnęką** dostaje kilka pudełek po obrysie zamiast jednego (`_footprint.mjs`, wołane przez `furn`), więc przy narożniku stołu
albo prasy nie ma niewidzialnej ściany. `furn(..., { fit: true })` liczy obrys osobno pod siedziskiem, pod blatem i na wysokości głowy,
także przy dowolnym kącie: do kabiny, foteli i stanowisk z nadstawką. Meble po misjach stoją w `campaignFurniture` i mają kolizję. Sklepienie, schody, namioty, prasa i makieta mają dokładną siatkę dla pocisków
(`hubPrecise` w `bakeDecorShapes.mjs`): w `collisionAudit` strzałów zatrzymanych w powietrzu jest 1225 zamiast 9154, a najdalszy
staje 0,5 m od powierzchni zamiast 1,4 m.

**Kolizje.** Sklepienie ma schodkowe bryły dla ciała (`vaultColliders`), bo z barierki tarasu da się podwójnym skokiem dosięgnąć
wezgłowia. Sonda gracza z `--advanced`: zero upadków, wyjść poza obrys i pułapek.

**M15.** Misja dzieje się nad halą. Ludzie przeczekują obławę za bramą zaspawaną od środka (wspominają o tym Halszka i Dyszel).
`buildM15.mjs` pomija wszystko, co leży w Dolnej, i stawia płyty w bramie, oknach i na schodach kurierów (`dolnaPlates`).

**Światło.** Układ ma 95 świateł z limitem 100 w schemacie; pula rysuje 8 naraz, a światła Dolnej liczą się tylko dla oka w Dolnej
albo przy oknach Kuźni (`visibleFrom`). Resztę robi emisja neonów, map i tablic oraz plamy światła na ścianach. Sklepienie jest granatowe i matowe (`dol_night_paint`), a sznury
żarówek robią z niego niebo. Światła sal wiszą nisko, żeby nie wypalały plam na stropie. Każda strefa ma swoją barwę: bursztyn przy
ludziach, błękit przy składzie, fiolet przy placu ćwiczeń, biel na osi. Ściany do 1,72 m mają zieloną lamperię, wyżej cztery murale.

**Płynność** (26 XII, build produkcyjny, 1920×1080, jakość wysoka bez auto-rozdzielczości, RTX 4070, bez vsync; średnie FPS
przed i po zadaniu K). Na komputerze pracowały równolegle inne zadania, więc liczby bezwzględne są zaniżone: porównywać tylko pary.
Nowy zapis to jedna runda, obciążenia procesora w niej nie zapisano. Koniec gry (poziom 30, 384 osoby) to runda przy obciążeniu 38–63%.
Bez wpływu obciążenia zostają wywołania rysowania.

| Punkt              | Nowy zapis: FPS | Koniec gry: FPS | Wywołania, koniec gry |
| ------------------ | --------------- | --------------- | --------------------- |
| start w Kuźni      | 60 → 90         | 40 → 63 (\*)    | 1789 → 1655           |
| Kuźnia na południe | 76 → 105        | 45 → 48         | 1884 → 1412           |
| brama hali         | 79 → 91         | —               | 1478 → 1345           |
| peron 1 na zachód  | 66 → 71         | 44 → 48         | 2431 → 2221           |
| antresola          | 68 → 78         | —               | 2489 → 2312           |
| Dolna: brama       | 89 → 85         | —               | 1208 → 1077           |
| Dolna: taras       | 92 → 90         | —               | 1267 → 1093           |
| Dolna: aleja       | 103 → 113       | —               | 1093 → 701            |
| Dolna: obóz        | 84 → 114        | 51 → 81         | 1353 → 682            |
| Dolna: tył sztabu  | —               | 36 → 71         | 2160 → 1116           |
| Dolna: szpital     | —               | 71 → 82         | 805 → 257             |

(\*) Pomiar „przed” trafił na większe obciążenie; w rundzie o zbliżonym obciążeniu start na końcu gry miał 33 → 33. Kreska: brak pary
zmierzonej w porównywalnych warunkach. Najcięższe miejsca to nadal start, peron 1 i antresola na końcu gry.

## Historia: projekt z XI 2026

Sekcje niżej opisują poprzedni układ i jego rundy poprawek. Generator tamtej wersji (`tools/hub/hideout/`) usunięto w XII 2026.

## 1. Dlaczego obecna wersja jest słaba (4–5/10)

- sufit na 5 m wszędzie: brak skali, „piwnica”, nie stacja; czarny strop w FPP;
- wszystko z prostopadłościanów i kilku modeli `city_*`; brak elementów, które mówią „metro”
  (sklepienie, kafle z nazwą stacji, tory w niecce, tunel z semaforami, schody ruchome, bramki, tablica odjazdów);
- jeden poziom (antresola 2,4 m to jedyny pion), brak widoków z góry i z dołu;
- płaskie, puste podłogi bez materiałów (beton bez lastryko, bez kafli, bez kałuż);
- zrzut z góry nic nie pokazuje (brak `ceiling: true`).

## 2. Koncepcja

**Węzeł Kamienna** to monumentalna hala peronowa ze sklepieniem kolebkowym (12 m), dwoma peronami
bocznymi, podwójnym torem w niecce i rzędem kolumn między torami. Na torze północnym stoi martwy
skład metra (3 wagony): środkowy to warsztat Miry, ostatni to sypialnia. Tor południowy jest częściowo zalany,
z przeciekiem ze sklepienia. Wzdłuż obu ścian biegną galerie na +5,5 m, spięte wysoką kładką nad torami.
Za łukowymi przejściami w ścianach podłużnych są dawne pomieszczenia stacji: bufet (jadłodajnia),
korytarze służbowe (kwatery), dyspozytornia (radio), rozdzielnia, hala biletowa (targ), pasaż kiosków (bar),
serwerownia (terminal drzew) i szyb nieczynnych schodów ruchomych pod zawalonym wyjściem na ulicę,
przez którego kratę wpada deszcz i światło neonów z miasta.

Filary nastroju: **skala** (sklepienie, kolumny, 80 m perspektywy), **życie** (23 NPC rozproszonych po
zakamarkach), **ciepło kontra chłód** (bursztynowe lampki i ogień Iskry na tle zimnych kafli i stali),
**opowieść w przestrzeni** (napisy, pamiątki, ściana zaginionych, rysunki dzieci, kot).

Paleta: ADR 0006. Otoczenie chłodne (grafit, granat, butelkowa zieleń kafli), neony wyłącznie
bursztyn `#ffae1a`, zieleń `#6dff4a`, fiolet `#8a5cff`, błękit `#3d7bff`, ciepła biel `#fff1d6`.
Zakaz czerwieni, cyanu i magenty w otoczeniu (semafory tunelu: bursztyn/zieleń/biel).

## 3. Układ (współrzędne świata, metry)

X na wschód, +Z na południe (jak w obecnym `hideout.json`), poziom główny `y = 0`, `playerSpawn` (0; 0; 9).
Obrys całości ok. x −46…46, z −32…34.

### 3.1 Hala peronowa H (serce)

| Element              | Zakres                                 | Uwagi                                                                                                                                                                 |
| -------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Peron północny P1    | x −40…40, z −13…−6, y 0                | lastryko, linia ostrzegawcza 0,5 m przy krawędzi, kolumny przyścienne co 8 m                                                                                          |
| Niecka toru T1 (pn.) | x −40…40, z −6…−1, dno y −1,6          | podsypka, podkłady, szyny (główka szyny y −1,3, podłoga wagonu = peron y 0), trzecia szyna; **skład 3 wagonów** x −30…12, oś toru z −4,5 (wagon przy krawędzi peronu) |
| Międzytorze          | z −1…1, dno y −1,6                     | rząd kolumn kaflowych 1,2 × 1,2 m co 8 m (x −36…36), dźwigają łuki sklepienia                                                                                         |
| Niecka toru T2 (pd.) | x −40…40, z 1…6, dno y −1,6            | częściowo zalana (płaska woda na y −1,1, x −10…20), przeciek ze sklepienia                                                                                            |
| Peron południowy P2  | x −40…40, z 6…13, y 0                  | spawn gracza na P2 przy x 0                                                                                                                                           |
| Sklepienie           | łuk nad z −13…13, wierzchołek y 15     | żebra co 8 m (model) na pilastrach 0…3 m, łuk od y 8,88 (prześwit nad galeriami ≥ 3,4 m), kasetony z lampami; `ceiling: true`                                         |
| Ściany podłużne      | z ±13…±14                              | kafle z mozaiką KAMIENNA co 16 m, łukowe przejścia do skrzydeł, plakaty                                                                                               |
| Galeria G1-N / G1-S  | x −36…36, z −13…−10,5 / 10,5…13, y 5,5 | pomost z barierką nad peronami, schody na obu końcach (x ±38)                                                                                                         |
| Kładka nad torami K  | x −8…−4, z −10,5…10,5, y 5,5           | stalowa kładka spinająca galerie; widok na całą halę                                                                                                                  |
| Przejścia przez tory | x −22…−19 i x 17…20, y 0               | pomosty Iskry z blach i podkładów nad nieckami (poziom peronu)                                                                                                        |
| Portal W             | x −46…−40, z −6…6                      | tunel zabarykadowany: worki, zasieki, reflektor, wartownik Grzesiek                                                                                                   |
| Portal E             | x 40…46, z −6…6                        | tunel do **poligonu** (stacja `arena`); zejście schodkami do niecki T1, semafory                                                                                      |

Stacja `missions` (Kapitan Szron): P1, środek x −6, z −10 — stół operacyjny pod kładką, nad nim na ścianie
północnej **wielka tablica odjazdów** (set piece `departureBoard`) przerobiona na tablicę misji i duży zegar stacyjny.
Stacja `workshop` (Mira): w środkowym wagonie składu (x −15,75…−2,25), drzwi otwarte na P1 (x −10,2…−7,8), stół warsztatowy w wagonie;
środek strefy w wagonie (x −9, z −4,6) — dno niecek na y −1,6, więc podłoga wagonu wypada na y 0 = poziom peronu.
Stacja `arena` (Witek obok, worek treningowy): P1, wschód x 34, z −9, przy zejściu do portalu E.
Stacja `talents` (Doktor Wolan): serwerownia S3.

### 3.2 Skrzydło północne (za P1, z −14…−32), poziom 0

Korytarz służbowy C-N: x −34…26, z −17…−14 (3 m, strop 3,5 m, rury, kable, lampy kratowe) — łączy pomieszczenia i daje pętlę.

| Pomieszczenie                  | Zakres               | Zawartość                                                                                                                                                     |
| ------------------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| N1 Jadłodajnia (dawny bufet)   | x −34…−18, z −30…−17 | lada Heli z garnkami i parą, neon JADŁODAJNIA, 3 stoły z ławami, lampiony, kafle bufetu, okienko wydawki; Hela + jedzący Jarek, Ewa, Bogna, Feliks            |
| N2 Kwatery (labirynt)          | x −16…2, z −32…−17   | przejście przez dawne szatnie: prycze piętrowe za zasłonami, 5–6 boksów, wąskie przejścia, pranie, rysunki dzieci, kącik sanitariuszki (Zofia), Teo na pryczy |
| N3 Radio Iskry (dyspozytornia) | x 4…14, z −28…−17    | pulpit dyspozytora z mapą linii, odbiorniki, mikrofon, wygłuszenie; Lena                                                                                      |
| N4 Rozdzielnia                 | x 16…26, z −28…−17   | szafy wysokiego napięcia, generator, kable, iskry; Iga kuca przy puszce                                                                                       |

### 3.3 Skrzydło południowe (za P2, z 14…34), poziom 0

Hala biletowa łączy się z P2 szerokim łukiem (x −30…−18).

| Pomieszczenie                         | Zakres                  | Zawartość                                                                                                                                                                                                            |
| ------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1 Targ (hala biletowa)               | x −36…−14, z 14…32      | rząd bramek biletowych, kasy biletowe za szybą (jedna to **legowisko kota**), stragany pod plandekami, lampki, Marek handlarz, Kuba tragarz (trasa)                                                                  |
| S2 Bar „Ostatni Kurs” (pasaż kiosków) | x −12…4, z 14…26        | lada, szafa grająca, parkiet, boksy z kanapami; Rudy, Nina, Stary Tomasz przy beczce z ogniem                                                                                                                        |
| S3 Serwerownia (terminal drzew)       | x 8…22, z 14…26         | szafy z ekranami, hologram, kable podłogowe; Doktor Wolan, Bajt (siedzi)                                                                                                                                             |
| S4 Szyb schodów ruchomych             | x 24…36, z 14…34        | 3 nieczynne schody ruchome (rampa ok. 26°) w górę do zawalonego wyjścia na ulicę na y ok. 8; krata z deszczem i snopami światła (set piece `lightShaft`), kałuże, gruz; podest na górze z widokiem w dół (zakamarek) |
| S5 Ściana zaginionych                 | wnęka x −12…−4, z 28…32 | zdjęcia, świeczki, kwiaty (ciepła biel), cicha nisza                                                                                                                                                                 |

### 3.4 Zakamarki (min. 8, każdy z detalem nagradzającym eksplorację)

1. dach składu metra — drabina przy wagonie 1, widok na halę; 2. wagon-sypialnia (ostatni wagon) z kocami i lampką;
2. legowisko kota w kasie biletowej; 4. kryjówka dzieci (Ola, Staś) pod schodami galerii, rysunki kredą;
3. wnęka pod kładką w niecce T2 z łódką z drzwi i świeczką (zalany tor); 6. górny podest szybu schodów ruchomych pod kratą z deszczem;
4. galeria — kącik obserwacyjny z lornetką i mapą miasta; 8. dawna toaleta stacyjna w korytarzu C-N z graffiti Iskry;
5. Ściana zaginionych; 10. zabarykadowany portal W z reflektorem i workami.

## 4. NPC (wszyscy 23 obecni, te same `id` i teksty)

Pozycje docelowe: Szron P1 przy stole misji; Mira w wagonie 2; Wolan i Bajt w S3; Tomasz przy beczce w S2;
Hela, Jarek, Ewa, Bogna, Feliks w N1; Lena w N3; Zofia, Teo w N2; Iga w N4; Marek w S1; Grzesiek przy portalu W;
Rudy i Nina w S2; Witek przy stacji `arena`; Kuba trasą S1 → P2 → przejście; Paweł patroluje P1/P2 przez przejścia;
Ola i Staś trasą po P2 i do kryjówki pod schodami. Galerie: co najmniej 2 postacie na y 5,5 (np. Paweł z trasą
po galerii lub nowa rola nie jest potrzebna — można przenieść Grześka na galerię z lornetką, jeśli silnik obsłuży
NPC na poziomach). Kwestie w `npcs.pl.json` odnoszące się do starych miejsc (pasaż, peron B, wagon) aktualizujemy.

## 5. Etapy i wykonawcy

| Etap                  | Co                                                                                                                                                                                                                                                                                                                             | Wykonawca                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| A. Silnik             | `HubScene`: rotacja bloków (rampy), `ceiling`, `walkable`, modele wszystkich prefiksów z `CITY_MODEL_PREFIXES` + nowy `met_`, `setPieces` w schemacie kryjówki, nowe set piece'y `departureBoard`, `lightShaft`, `waterSurface`; walidacja wielu poziomów dla NPC (stojący/trasa na bloku `walkable`); stacje dalej na `y = 0` | Codex `gpt-6.2-astra` high                   |
| B. Modele             | zestaw Blender `tools/blender/sets/metro_kamienna.py` → `met_*.glb` (lista w §6)                                                                                                                                                                                                                                               | Codex `gpt-6.2-astra` high (osobne zlecenie) |
| C. Tekstury           | ok. 20 tekstur (§7) przez `bridge.py image`, sekwencyjnie                                                                                                                                                                                                                                                                      | Codex imagegen                               |
| D. Generator          | `tools/hub/hideout/*.mjs` → `src/data/hub/hideout.json`, plan stacji (`zones`), NPC, rekwizyty, kot, szczury                                                                                                                                                                                                                   | Codex `gpt-6.2-sol` high, potem iteracje     |
| E. Teksty i dokumenty | `npcs.pl.json`, `props.pl.json`, nazwy stref, `docs/systems/hub.md`                                                                                                                                                                                                                                                            | Gemini `gemini-4-argon-medium`               |
| F. Ocena              | zrzuty, ocena ≥ 8/10, lista poprawek, rundy                                                                                                                                                                                                                                                                                    | Opus (+ Gemini druga opinia)                 |

## 6. Modele `met_*` (Blender, Neon Noir, przód +Z, pivot na dolnej ścianie)

`met_vault_rib` (żebro sklepienia 26 m × 12 m, profil łuku), `met_vault_coffer_bay` (segment kasetonów sklepienia 8 m z lampami),
`met_column_tiled` (kolumna 1,2 × 1,2 × wys. z głowicą rozchodzącą się w łuk), `met_wall_tile_arch` (łukowe przejście z kaflami i opaską),
`met_platform_edge` (krawędź peronu 4 m: płyta, linia ostrzegawcza, gzyms nad niecką), `met_track_segment` (4 m toru: podkłady, szyny, trzecia szyna z osłoną),
`met_train_car` (wagon 13,5 × 3,6 × 2,8 z otwieranymi drzwiami — wersja zamknięta), `met_train_car_open` (z otwartymi drzwiami i wnętrzem: siedzenia, poręcze),
`met_train_cab` (czoło wagonu z reflektorami), `met_escalator` (schody ruchome 12 m, nachylenie 26°, balustrady), `met_stairs_steel` (bieg schodów galerii),
`met_gallery_railing` (barierka 4 m), `met_footbridge` (kładka 4 m z kratownicą), `met_departure_board` (rama tablicy odjazdów 8 × 2 m),
`met_station_clock` (zegar dwustronny na wysięgniku), `met_ticket_gate` (bramka biletowa), `met_ticket_booth` (kasa z szybą, wnętrze puste),
`met_kiosk_shutter` (kiosk z roletą), `met_tunnel_portal` (portal tunelu 8 × 6 z semaforem), `met_signal_lamp` (semafor 3-komorowy),
`met_bench_station` (ławka peronowa), `met_bunk_bed` (prycza piętrowa z materacami), `met_curtain_rail` (zasłona na drążku 2 m),
`met_sandbag_wall` (worki 2 m), `met_cable_bundle_wall` (wiązka kabli 4 m), `met_pipe_run_ceiling` (rury pod stropem 4 m),
`met_rubble_pile` (gruz), `met_grate_ceiling` (krata wyjścia z deszczem — rama), `met_shrine_candles` (świeczki i zdjęcia),
`met_drafting_table` (stół operacyjny Szrona z mapą), `met_hanging_banner` (baner Iskry na linkach), `met_lamp_pendant` (lampa wisząca stacyjna), `met_ladder_steel` (drabina 3,2 m na dach wagonu), `met_track_buffer` (kozioł oporowy z bursztynowymi światłami).

Teksty klimatyczne (szkic z lokalnego modelu, wybrane): Ściana zaginionych — „Marta K. — ostatnio przy Bulwarze. Wróć.”,
„Mateusz G. — ostatni raz przy tunelach.”, „Piotr W. — nie wrócił z nocnej zmiany.”, „Nadia K. — szukam dzieci.”;
kreda dzieci — „KOT RYŚ KRÓL STACJI”, „KTO ZNIKŁ?”.

## 7. Tekstury

`surfaces/met_terrazzo` (lastryko peronu, ciemne z jasnym kruszywem), `met_wall_tile_green` (kafle ścienne butelkowa zieleń z fugą),
`met_wall_tile_cream` (kafle kremowe zabrudzone), `met_vault_concrete` (beton sklepienia z zaciekami), `met_ballast` (podsypka z podkładami),
`met_platform_edge_strip` (płyta ostrzegawcza z wypustkami, żółto-bursztynowa), `met_rubber_floor` (guma wagonu);
`signs/met_kamienna_mosaic` (mozaika nazwy KAMIENNA), `signs/met_exit_closed` (WYJŚCIE — zamknięte), `signs/met_line_map` (mapa linii metra z Iskrą),
`signs/met_platform_numbers` (PERON 1 / PERON 2);
`posters/met_poster_safety` (stary plakat BHP metra), `posters/met_kids_drawings` (rysunki dzieci), `posters/met_missing_wall` (ściana zaginionych — zdjęcia bez twarzy, sylwetki),
`decals/met_graffiti_iskra` (graffiti z błyskawicą), `decals/met_water_stain` (zaciek), `decals/met_chalk_hopscotch` (klasy kredą);
`screens/screen_departures` (tablica odjazdów → misje), `screens/screen_metro_cctv` (podgląd kamer), `screens/screen_dispatcher` (pulpit dyspozytora).

## 8. Kryteria oceny (Opus, każde 0–10, średnia ≥ 8 i żadne < 7)

1. Skala i pion — sklepienie, galerie, kładka, szyb schodów; czy w FPP czuć monumentalność.
2. Tożsamość metra — natychmiast czytelna stacja (tory, wagony, tunel, kafle z nazwą, tablica).
3. Zakamarki — ≥ 8 nisz z detalem, pętle przejść, brak ślepych pustych pokoi.
4. Życie — NPC w sensownych miejscach, siedzący, pracujący, chodzący; kot, szczury.
5. Światło i paleta — Neon Noir, ciepłe wyspy Iskry, brak czarnych stropów, brak smug bloomu.
6. Materiały i detal — brak gołych prostopadłościanów w kadrze, zróżnicowane podłogi i ściany.
7. Czytelność stacji gry — 4 stacje łatwo znaleźć, napisy, interaktywne jasne.
8. Wydajność — ≥ 60 FPS na średniej jakości (profil jak w `docs/wydajnosc-profil-2026-11.md`).

## 9. Realizacja etapu D (generator, XI 2026)

Generator: `node tools/hub/kamienna/build.mjs [--check]` → `src/data/hub/hideout.json` (opis plików w `docs/systems/hub.md`).
Odstępstwa od §3, wymuszone geometrią modeli i walidacją:

- **Poziomy:** dno niecek y −1,6 (główka szyny −1,3, podłoga wagonu y 0); żebra sklepienia stoją na pilastrach 0…3 m,
  łuk zaczyna się na 8,88 m, wierzchołek 15 m — przy wierzchołku 12 m sklepienie wchodziło w głowę na galeriach 5,5 m.
- **Skład:** oś toru T1 z −4,5 (wagony przy krawędzi P1), wagony x −30…12 (−23,25 zamknięty, −9 warsztat Miry, 5,25 sypialnia),
  czoła z reflektorami na obu końcach; drzwi otwarte na P1 na środku wagonu (x ±1,2), próg-kładka z peronu.
- **Przejścia przez tory:** x −34,8…−32,4 (zachód, poza składem) i x 14,5…17,5 (wschód, między kolumnami).
- **Galerie:** pomosty x −28…28; schody G1-N na obu końcach (x −36,7…−28 i 28…36,7), G1-S tylko zachód
  (wschodni koniec G1-S to kącik obserwacyjny z lornetką i mapą — zakamarek 7), bo łuk do szybu S4 leży przy x 28.
- **Kładka K:** x −7,2…−4,8; stół misji i tablica odjazdów przy x −4 (tablica między pilastrami x −8 i 0).
- **Łuki hali:** N przy x −20, 4, 20 (do korytarza C-N), S przy x −20 (targ), −4 (bar), 12 (serwerownia), 28 (szyb).
- **Szyb S4:** schody ruchome w skali 1,3 (26°) do podestu y 7,2 (nie 8), krata nad podestem, snop światła `lightShaft`.
- **Stacja poligonu:** terminal przy ścianie czołowej E (x 37,7; z −11,6), worek na bramownicy x 33.
- **Galerie z NPC:** Grzesiek (wartownik z latarką, G1-S zachód) i Paweł (patrol G1-N → kładka → G1-S).

### 9.1 Runda poprawek po etapie D (XI 2026, ocena wyjściowa ok. 6,5–7/10)

- **Ściany:** materiał `met_wall_tile_green` jaśniejszy (`tint` `#7aa886`, `scale` 0,6, `bump` 0,35 w `arenaMaterials.json`),
  żeby fuga i kafle były czytelne. Dolny pas ścian podłużnych i czołowych hali (przy peronach) ma cokół 0…0,32 m
  (`met_vault_concrete`), bursztynowy pas linii stacji 2,28…2,42 m (`hivis`, wystaje 1,5 cm — plakaty leżą przed nim)
  i stalową listwę 3,48…3,62 m; pod tablicą odjazdów (x −7,6…−0,4) tylko cokół, na odcinku P1 ściany E (terminal poligonu)
  bez listew. Targ S1 i szyb S4 mają kremową okładzinę do 1,4 m (`tint` `#b9b29c`), S1 także pas i listwę na ścianie E.
  Ściany czołowe: listwa nad portalami (2,9 m), mural (W) / baner Iskry (E) 6 × 3 m, napis KAMIENNA na 8 m, dwa kinkiety.
- **Światło hali (bez nowych świateł punktowych):** kinkiety `light_panel` na licu pilastrów (2,3…2,95 m; bez pilastrów
  za schodami galerii x ±32), pasy `light_panel` po obu stronach podciągu kolumn (4,5 m, `ceiling`), świecące lico galerii
  (`neon_amber`, 8 cm), poświata semaforów portali (`neon_green`/`neon_amber`), podświetlone napisy kierunkowe nad łukami
  (JADŁODAJNIA · KWATERY, RADIO ISKRY, ROZDZIELNIA, TARG, BAR OSTATNI KURS, SERWEROWNIA, SCHODY · WYJŚCIE) na ciemnej
  tablicy 4,5…5,0 m. Trzy światła pod sklepieniem mają natężenie 2,2 i zasięg 22 m. Motyw: `hemiGround` `#665c86`
  (powierzchnie skierowane w dół, czyli sklepienie, dostają więcej światła otoczenia), `hemiSky` `#7584a6`,
  `hemiIntensity` 2,6, mgła `#2a2128` do 85 m, `plaster` `#8a90a2`, `concrete` `#5f6b84`.
- **Przekrój i widok z góry:** gzyms świetlny na 9,3 m ma `ceiling: true` (jasne linie w `10-top` znikły).
- **Szyb S4:** skośne pasy `light_panel` 2,6 m nad biegiem na obu ścianach (nowy pomocnik `slopeBox` w `_kit.mjs`),
  stalowa listwa 1,1 m nad biegiem (po zachodniej stronie od z 19,2, żeby nie przecinać drzwi do serwerowni), cokół,
  8 reklam w ramach z listwą świetlną (plakaty Iskry i naklejone afisze), mural i baner wysoko nad biegiem,
  10 lamp-pochodni na balustradach między biegami (x 28,5 i 31,5), świetlówki pod stropem, światło bursztynowe
  w połowie biegu; na podeście ognisko w beczce (drugi `fires`), znak ISKRA i świecąca rama zawalonego wyjścia, girlanda.
- **Życie na peronach:** pranie między pilastrami x 8…16 (P1), skrzynie, automat, rośliny w donicach, namiot i worki pod
  schodami G1-N (P1 zachód), legowiska z kocami i stolik herbaciany ze skrzynkami (P2), lampiony i girlandy pod pomostami
  galerii w przęsłach bez łuków, lampion, ciepła lampka i graffiti przy kryjówce dzieci (34 światła w układzie).
  Wszystko pod ścianami, poza trasami NPC (≥ 1 m), stacjami i biegami schodów.

### 9.2 Runda 3 (XI 2026, ocena wyjściowa ok. 7,5/10)

- **Sceny pod kadr:** krąg przy ognisku w beczce na P2 obok spawnu (x −3,2; z 7,6; trzy skrzynki-siedziska,
  bursztynowe światło z pulsem — 35. światło, trzeci `fires`), wózek z makaronem i skrzynie przy krawędzi P2 (x 4,6),
  trzy sznury z praniem przez całą szerokość P2 (x −10, −16, −24; słupki przy krawędzi z 7 i przy ścianie z 12,3,
  linka 2,56 m, pranie od 1,95 m — ponad wysokością ciała), stragan pod daszkiem na P1 przy ścianie W, na galerii G1-N
  (widocznej ze spawnu nad składem) banery Iskry pod pomostem, pranie na barierce i punkt obserwacyjny ze stołem z mapą.
- **NPC nie przestawiono:** kandydaci (Teo, Jarek, Ewa i inni) mają rozmowy grupowe liczone od środka ciężkości
  uczestników (`HubChatter.distance`), np. `hela_jarek_ewa_supper`, `zofia_teo_station`; pozostali mają rezerwacje
  miejsc albo kwestie przypisane do miejsca. Przeniesienie bez zmiany tekstów (trwa ich przegląd) zepsułoby rozmowy.
- **Górne partie ścian:** ściany podłużne hali nad galeriami — zielony pas kafli 6,95…7,25 m pod napisami KAMIENNA,
  korytko kablowe (8,45 m) i rura (8,74 m) z `ceiling`, zacieki, tabliczki; szyb S4 — skośny pas kremowych kafli
  3,6 m nad biegiem, korytko i rura pod stropem, kratki wentylacyjne, zacieki; targ S1 — korytka z rurą na ścianach
  W, E i S, zacieki, tablica KASY BILETOWE nad kasami.
- **Kryjówka dzieci:** ciepła lampka przesunięta na (−28,8; 1,7; 11,0), natężenie 2,0, zasięg 7 m, żeby `CityLights`
  częściej ją wybierał i doświetlał Olę.
- **Kanapa przy spawnie** przesunięta na x −0,3…2,5 (rekwizyt `seat_platform_couch` na x 1,1), nie nachodzi na kiosk.
- **Tablica odjazdów:** losowe znaki w jednym wierszu to animacja klapek (`DepartureBoard.update`: co
  `boardIntervalS` = 4 s jeden wiersz przez `boardFlipS` = 0,65 s pokazuje losowe litery), nie błąd danych.
- **Zrzuty:** `node tools/screens/hideoutShots.mjs [katalog] [audit|fpp|all] [filtr]` (10 widoków audytu i 19 ujęć FPP;
  bez obserwacji plików i HMR, z dopuszczeniem rzeczywistej ścieżki `node_modules` dla worktree).

### 9.3 Runda 4 (XI 2026, ocena wyjściowa ok. 7,8/10)

- **Spawn „pocztówka”:** `playerSpawn` (−3,2; 0; 12,2) pod galerią G1-S, patrzy na północ: przed graczem krąg przy
  ognisku (beczka x −3,2, z 7,6), dalej skład, tablica odjazdów i sklepienie. Ujęcie `fpp-01` to `hub tp -3.2 12.2 0 2`.
- **Nowi NPC (27 zamiast 23, na końcu listy):** Kaja (Palaczka, siedzi na skrzynce przy ognisku x −5,0; z 7,6),
  Bruno (Monter torów, siedzi x −1,4; z 7,6), Irena (Była konduktorka, stoi x −4,5; z 9,1), Olek (Kurier, przy wózku
  z makaronem x 5,6; z 9,4). Siedziska przy ognisku mają wierzch 0,48 m. Teksty robocze w `npcs.pl.json` (po 1 kwestii).
- **Posadzka peronów:** `met_terrazzo` `tint` `#6c7384` (jaśniejsza w FPP).
- **Mgła w tunelach:** wolumeny `lightShaft` w głębi portali (E błękit 0,55, W ciepła biel 0,35).
- **Tekstury partii 2:** reklamy `met_ad_*` w ramach szybu S4, `met_iskra_nie_gasniemy` przy stacji misji,
  `met_iskra_metro_jest_nasze` na kolumnie x −4 w osi spawnu, `met_route_m1` na ścianie P2 (x −12 i 24),
  `met_track_voltage` na licu peronów przy zejściach na tory, graffiti `met_graffiti_wegielek` (targ, przy kasach)
  i `met_graffiti_kamienna_zyje` (P2 przy łuku do S4), zacieki `met_limescale_drips` / `met_rust_drips` w hali, S4 i S1,
  ekran `met_screen_service_error` podwieszony pod galerią G1-N nad P1 (x −10). `HubDecor` obsługuje ekrany
  `screens/met_screen_*` (świecący materiał w bloomie) obok nadruków `screen_*`.

### 9.4 Runda 5 (XI 2026, ocena wyjściowa ok. 8,0/10)

- **Płomień przed spawnem:** przyczyną była bardzo słaba emisja płomienia (`tuning.hub.fireBrightness` 0,38,
  `fireOpacity` 0,55, addytywnie na jasnej posadzce). Teraz 0,72 i 0,85 (rozmiar bez zmian, w limicie testu), a w beczce
  świeci żar (`neon_amber` na 0,86–0,9 m), widoczny z wysokości oczu.
- **Ciepły krąg:** światło ognia 2,4 / 11 m (najwyższe dopuszczalne natężenie, więc `CityLights` wybiera je przy spawnie)
  i drugie bursztynowe 2,0 / 9 m od strony spawnu (twarze NPC, posadzka, kolumny). Układ ma 36 świateł (limit testu).
- **Sklepienie i szyb:** trzy światła pod sklepieniem 2,4 / 24 m, światło w szybie S4 2,4 / 18 m wyżej w biegu,
  motyw `hemiGround` `#75699a` (więcej światła otoczenia na powierzchniach skierowanych w dół; `hemiIntensity` bez zmian 2,6).
- **Kolejni NPC** (teksty robocze po 1 kwestii w `npcs.pl.json`, pełne dopisze Gemini):
  Łucja (praczka, x −9; z 11,6, przy praniu P2), Tadek (straganiarz, x −36,2; z −9,4, stragan P1), Wiesia
  (obserwatorka, galeria G1-N x 12; z −11; y 5,5, przy stole z mapą). Razem 30 NPC.

### 9.5 Runda 6 (XI 2026, ocena wyjściowa ok. 8,2/10, najsłabsze światło)

Bez nowych świateł punktowych (dalej 36) i bez zmian motywu (`hemiIntensity` 2,6). Zrzuty: `artifacts/maps/hideout/after-r6/`
(runda 7, drobne poprawki: `after-r7/`).

- **Płomień beczek:** decyzja koordynatora — limit testu płomienia poluzowany do szer. < 0,8 m i wys. < 1,3 m (z migotaniem);
  płomień może wystawać nad beczkę, ale jest węższy niż jej otwór. `fireSizeScale` 0,7 (było 0,45), `firePlanes` 3,
  `fireBrightness` 0,85, `fireOpacity` 0,9, `fireHeightRatio` 1,45, mocniejsze migotanie (0,12 / 0,07) i `fireSway` 0,3
  (płomień węższy, gdy strzela w górę). Tekstura: trzy języki ognia na całą wysokość i gorący rdzeń (wcześniej kropla
  świecąca tylko w dolnych 60% płaszczyzny). Rozmiary: 1,05 (spawn), 1,0 (bar), 0,9 (podest S4); podstawa płomienia
  bez zmian na krawędzi beczki (kotwice dźwięku ognia w `hideoutAmbience.json`).
- **Poświaty `glow` (nowy rodzaj panelu, `HubDecor`):** addytywny quad z gradientem (`radial`, `up`, `down`, `soft`),
  barwa wyłącznie z palety ADR 0006, bez bloomu, widoczny tylko od przodu, scalany w komórkach. Strojenie:
  `tuning.hub.glowStrength`, `glowDefault`, `glowFalloff`. Użycie: plamy kinkietów na kaflach i licach pilastrów (bursztyn),
  łuna spod galerii na dolnym pasie ścian (ciepła biel), łuna lamp galerii na górnym pasie (oprawy `neon_amber` na pomoście
  przy ścianie, na przemian bursztyn / ciepła biel; w skrajnych przęsłach x ±35,8 na wsporniku 6,7 m), kinkiety i mural
  ścian czołowych, okna składu (ciepłe `soft` przed szybami, nierówna jasność segmentów, bez środkowego segmentu przy
  otwartych drzwiach od P1), szyb S4 (łuna listew nad reklamami, łuna listwy 10,4 m, mural / baner od dołu, halo lamp
  na balustradach widoczne od dołu biegu, plama ogniska na podeście).
- **Świecące łuki sklepienia:** listwa `neon_amber` (14 cm) na spodzie każdego z 11 żeber — od nogi nad galerią (6,8 m)
  przez zwornik; profil z pomiaru `met_vault_rib.glb` (`RIB_INTRADOS` w `_hall.mjs`). Rytm łuków w głąb hali daje głębię
  w fpp-01, fpp-02, fpp-05 i widokach audytu.
- **Kasetony:** plakaty z polem `glow` świecą własną teksturą (`posterGlowStrength`) — reklamy szybu S4 (0,5 / 0,35),
  mural i baner nad biegiem (0,35), nowy górny rząd reklam S4 (z 20,2 na obu ścianach), plakat Iskry w targu.
- **Szyb S4:** poziome pasy `light_panel` na 10,4 m z bursztynową łuną w dół, kasetony wysoko nad biegiem, halo lamp.
- **Targ S1, ściana wschodnia:** herbaciarnia przy ścianie (`bw_targ_tea_counter`, stołki, neon HERBACIARNIA w bursztynie,
  dwie lampy wiszące, lampiony, plama ciepła na kaflach), pod graffiti NURA skrzynki i worek w plamie światła lampy,
  nad drzwiami do baru fioletowy napis BAR OSTATNI KURS z łuną; plakat Iskry przeniesiony na z 30,6 (podświetlony).
- **Runda 7 (drobne):** miękka krawędź plam `radial` (smoothstep), łuna listwy szybu w bursztynie, kinkiety górnego pasa
  w skrajnych przęsłach, słabsze okna składu i plama herbaciarni (mniej przepaleń w fpp-02 i fpp-12).
- **Ocena Opusa po rundzie 7 (zrzuty `after-r7/`):** skala i pion 9, tożsamość metra 9, zakamarki 8, życie 8,
  światło i paleta 8,5, materiały i detal 8, czytelność stacji 8,5, wydajność 8 (bez pomiaru FPS) — średnia ok. 8,4.
  Słabe: górne partie ścian szybu S4 nadal ciemnozielone poza kasetonami, poświaty okien składu z bliska (fpp-02) jak
  jednolite pasy, ogień przy samej kamerze w fpp-02 zajmuje róg kadru.

### 9.6 Runda 8 (XI 2026, ocena wyjściowa ok. 8,4/10, słabe pomieszczenia boczne)

Hala, sklepienie i szyb S4 bez zmian w układzie; dalej 36 świateł punktowych, motyw bez zmian. Nowy plik generatora
`tools/hub/hideout/_interiors.mjs` (wołany z `build.mjs` po `buildWings`): małe rekwizyty to bloki na blatach i półkach,
wolno wiszące tkaniny (pranie, zebrane zasłony) to cienkie bloki w barwnych materiałach (panele `tiles` muszą leżeć na
licu ściany — test okładzin), koc zwisający z pryczy i kurtka na przegrodzie to panele `tiles` na licu bloku, zdjęcia
i kartki to naklejki, duże modele stoją na niewidocznym koliderze (audyt `noCollisionLargeProp`). Bloków 1483
(było 1279), dekoracji 244 (było 196). Zrzuty: `after-r8/`.

- **Kwatery N2 (fpp-08):** każda z 8 pryczy ma innego lokatora — koce na obu poziomach z różnych materiałów (fiolet,
  zieleń, granat, bursztyn, plandeka, plusz, biała pościel sanitariuszki), lekko skręcone, poszewki, koc złożony w nogach,
  kołdry w łaty (`targ_tarp_pattern`), koc zwisający z krawędzi, skrzynki i buty pod pryczą, lampki-klipsy (`neon_*`)
  z plamą `glow` na ścianie, pranie na lince nad pryczą (przy południowych od strony przejścia, żeby nie zasłaniało kadru),
  lampki do czytania (`res_table_lamp`) na skrzynkach i szafkach nocnych (`res_nightstand`) z plamą na przegrodzie,
  szafki w boksach (`lab_locker_bank`, `res_coat_closet`, `mall_clothes_rack`, wózek `bw_med_cart` i dyplom u Zofii),
  zasłony zasunięte do połowy z innych tkanin, zdjęcia i kartki nad pryczami, plakat i półka na przegrodzie, chodniki.
- **Bar „Ostatni Kurs” (fpp-13):** dwa regały z butelkami `res_wine_rack_wall` (emisja półek) z bursztynową łuną za ladą
  (zamiast drewnianej skrzyni), szyld BAR wyżej, bursztynowa listwa pod blatem lady i fioletowa przy posadzce, butelki,
  kubki i nalewak, stołki na nodze (poduszka, rura, stopa; wierzch 0,48 bez zmian), trzy lampy wiszące nad ladą i trzy
  stoliki barowe z lampką, kubkami, kartami i popielniczką pod lampami z łuną, lampki na stolikach w boksach i łuna nad
  kanapami, głośnik i fioletowa łuna przy szafie grającej, plakat NOCNY RYTM, boazeria do 1,2 m z listwą, rury pod stropem,
  szyldy `cocktail` (fiolet) i `beer` (bursztyn), naklejki.
- **Radio N3 (fpp-09):** ściana monitorów `res_cctv_monitor_wall` nad konsolą nagraniową z krzesłem, tablica z mapą
  i notatkami `lab_corkboard_evidence` nad Leną, panel wygłuszający z łuną przy drzwiach do rozdzielni, szafka na akta,
  kubki i papiery na pulpicie.
- **Rozdzielnia N4 (fpp-10):** szyna zbiorcza `fus_wall_power_busbar` z fioletową łuną, ściana narzędzi, skrzynka
  przyłączowa, korytko kablowe z błękitną listwą pod podciągami, napis UWAGA! 15 kV, mata dielektryczna; wiązka kabli
  na ścianie wschodniej przesunięta na z −20,4.
- **Serwerownia S3, jadłodajnia N1, Ściana zaginionych S5:** dwie szafy chłodzone z fioletową łuną i korytko kablowe;
  miski i kubki przed jedzącymi, tablica menu i kartka z zupą dnia; dziesiątki przypiętych legitymacji i kartek na
  trzech ścianach, znicze także na posadzce, kapliczka w kącie, ciepła łuna świec.
- **Usterki z rundy 7:** poświata okien składu osobno dla każdej szyby (pomiar `door_glass`: okna 1,59 m co 1,84 m,
  okna drzwi 0,88 m), część okien prawie ciemna, na przemian bursztyn i ciepła biel — z bliska widać okna, nie pasy.
  Szyb S4: dwie dłuższe, słabe łuny ciepłej bieli w dolnej części ścian (z 17,2 i 21,6).
- **Uwaga techniczna:** panele `tiles` wielkości zdjęcia (ok. 0,2 m) z jasnym odcieniem renderują się w kryjówce jako
  ciemne kwadraty (cień i kontur), dlatego zdjęcia i kartki to naklejki (`med_card_tymon`, `note_*`, `targ_ee_origami`).

### 9.7 Runda 9: audyt (XII 2026)

Lista usterek i ich stan: `docs/maps/hideout-audyt.md`. Zrzuty: `artifacts/maps/hideout/audit-xii-0/` (przed)
i `audit-xii-4/` (po), 45 kadrów FPP.

- **Meble zamiast brył:** 33 nowe modele (`docs/assets.md`). Pomocnik `furn` w `_kit.mjs` stawia model i niewidoczny
  kolider pod jego obrysem; `fireBarrel` i `railBars` robią to samo dla beczek z ogniem i barierek.
- **Ślady kampanii** (`after` / `until`) są w `_campaign.mjs`. Wcześniej istniały tylko w JSON-ie i przebudowa mapy
  by je skasowała. Nowe napisy dopisuj na końcu listy: nakładka angielska dopasowuje `neonTexts` po indeksie.
- **Pomieszczenia:** szachownica i mural w jadłodajni, tapeta art déco w barze, heksagony w toalecie i miejscu pamięci,
  olejna lamperia w kwaterach, stół z hologramem w radiu, transformator w rozdzielni, mural w targu i w korytarzu C-N.
- **Motyw:** jaśniejsze barwy materiałów (`paint`, `lacquer`, `metal`, `wood`, `fabric`, `machine` i inne), bo modele
  wychodziły prawie czarne. `hemiIntensity` bez zmian (2,6). Lampy pomieszczeń mają większy zasięg, do 2,4 natężenia.
- **QA:** `npm run map:qa -- hideout` działa i pilnuje kryjówki w `mapQa.test.ts` (0 błędów). Trzy ostrzeżenia zostają
  świadomie: łódź w zalanym tunelu poza obszarem gry oraz dwie rampy, których dolny koniec jest wpuszczony w posadzkę.

### 9.8 Runda 10: cel 9/10 (21 XII 2026)

Użytkownik zgodził się na jasność ponad 2,6 i cieńszy kontur, ale tylko w kryjówce. Zrzuty: `artifacts/maps/hideout/r10-before/`
(przed) i `r10-final/` (po).

- **Woda na torach:** kwadratowa płyta zniknęła. Przed M15 na torze T2 leży płytkie rozlewisko z nieregularnym brzegiem
  między szynami (y −1,42). Po M15 zastępuje je tafla na całą nieckę (y −0,68, wcześniej −0,12, przez co cięła skład).
  Odbicia pokazują prawdziwą halę (`reflectBox`).
- **Kontur i światło:** blok `look` w motywie, `hemiIntensity` 4,6, światła sal do 18; światło otoczenia ciepłe z góry, chłodne z dołu (granatowe sklepienie).
- **Hala:** szyld „KAMIENNA” z zegarem na wprost spawnu, girlandy lampionów, mozaika przy ognisku, mural 15 × 5 m
  nad zachodnimi tunelami, łódka serwisowa. Rozmieszczenie: `tools/hub/hideout/_heroes.mjs`.
- **Sale:** turbogenerator (rozdzielnia), kabina nagraniowa (radio), rdzeń (serwerownia), wyspa handlowa (targ, zamiast
  dwóch przednich straganów), scena z pianinem (bar), zielona okładzina i lampiony (jadłodajnia), dywany.
- **Tablica misji:** krzyżyk po M06 przekreśla tylko wiersz Odlewni, a napisy końca kampanii nie nachodzą na tablicę.
- **M15:** poziom misji kopiuje kryjówkę. Po każdej zmianie układu uruchom
  `node tools/levels/buildM15.mjs --level` (bez flagi generator nadpisuje też ręcznie strojoną misję i fale).
