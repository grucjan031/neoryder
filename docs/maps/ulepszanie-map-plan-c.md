# Plan agenta C: boss5, boss6, run2, run17–run22, run26, run27 i elementy interaktywne

Zasady i rubryka: [qa.md](qa.md); plan wspólny: [ulepszanie-map-plan.md](ulepszanie-map-plan.md). Baza elementów
interaktywnych: [../systems/mechanisms.md](../systems/mechanisms.md) (scena `?scene=room-test&room=mechanismYard&debug=1`).

Kolumna „wrogowie”: punkty dostępne dla gracza bez trasy wroga (przed → po poprawce nawigacji agenta A).
Oceny „przed” po obejrzeniu wszystkich arkuszy obchodu (cztery kierunki z 6–16 punktów).

| Mapa  | Uwagi z obchodu                                                                                         | Wrogowie                                                     | Przed | Po  | Elementy interaktywne                                                                             | Stan          |
| ----- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----- | --- | ------------------------------------------------------------------------------------------------- | ------------- |
| run2  | piętra jednakowo granatowe, gołe ściany tylnych korytarzy, puste podesty, strzałka podłogowa do wejścia | 531 → 0                                                      | 6,5   | 8,3 | rzeźba Nova (zrzut, dwie dźwignie), wyłącznik światła, otwierany sklep z zapasami                 | etap 2 gotowy |
| run18 | spójne koszary, ale monotonna oliwka i beton, zero neonów, puste narożniki, płaska siłownia             | 143 → 0                                                      | 7,0   | 8,5 | silnik na wciągarce, zasilanie garnizonu, para w łaźni, butle z gazem w kuchni, skrytka zbrojowni | etap 2 gotowy |
| run20 | duże puste pokoje, szare kratki na ścianach, graffiti na oknach, dwa pokoje bez tras wrogów             | 442 → 0                                                      | 7,0   | 8,5 | pianino nad dziurą (dwie dźwignie), kuchenka z butlą, bezpieczniki piętra, skrzynia zabawek       | etap 2 gotowy |
| run17 | świetny rdzeń i oko na podłodze; puste ściany w galerii dolnej, wąskie szczeliny za schodami            | 252 → 0                                                      | 7,5   | 8,6 | wyładowanie rdzenia, mróz w serwerowni, lasery Depozytu 0, regał skrytki, światła archiwum        | etap 2 gotowy |
| run21 | mieszkania dobre; końce korytarza gołe, mało neonu                                                      | 1 → 0                                                        | 7,5   | 8,3 | kuchenka z butlą, para, bezpieczniki, podłoga w 74, lodówka                                       | etap 2 gotowy |
| run22 | hala dobra; tło szare, powtarzalny pas ostrzegawczy, suwnica tylko jako dekoracja                       | 17 → 0                                                       | 7,8   | 8,7 | zrzut kontenera, światła hali, para, wyładowanie ISKRA, skrzynia z zapasem                        | etap 2 gotowy |
| run26 | centrum dowodzenia mocne; ostre białe plamy odbić na ścianach, puste ściany działowe                    | 181 → 0                                                      | 7,8   | 8,6 | zgaszenie sali, holostół, halon w serwerowni, lasery archiwum, teczka ISKRA                       | etap 2 gotowy |
| run19 | kopuła i drzewo znakomite; ciemne płyty w śluzach                                                       | 119 → 0                                                      | 8,3   | 9,0 | jezioro pod prądem, mgła chłodząca, tryb nocny, wisząca wyspa ogrodu                              | etap 2 gotowy |
| run27 | gęsta i klimatyczna; pojedyncze puste ściany                                                            | 83 → 0                                                       | 8,5   | 8,8 | Dzwon Echa, Kamień, światła sali, fundusz sekty                                                   | etap 2 gotowy |
| boss5 | szczyt we mgle piękny; pudło drzwi na zboczu                                                            | – → Kane stał bezczynnie, gdy gracz był na skale: naprawione | 8,0   | 8,5 | – (dzika przyroda)                                                                                | etap 2 gotowy |
| boss6 | jaskinia dobra; środek areny ciemny, plamy przepaleń na ścianach                                        | – → zatrzymanie gry na 4 s przy rozszczepieniu: naprawione   | 8,0   | 8,4 | stalaktyty do zestrzelenia, prąd w kałuży, agregat                                                | etap 2 gotowy |

**Następny krok:** brak rozpoczętej pracy. Oceny po drugiej dogrywce (23 grudnia) pochodzą z obchodu z losowych punktów
(`mapTour --probe … --wait 2500`), nie z wybranych kadrów; wcześniejsze były zawyżone. Główna przyczyna „gołych” ścian:
materiał bez pola `albedo` pokazuje teksturę tylko jako słaby detal na płaskim kolorze. Jeśli mapa wygląda pusto, najpierw
sprawdź to pole. Pomysły na dalej: stopnie na biegach schodów i posadzka parteru run2, sala apelowa run18 jaśniejsza po
bokach, piąte mieszkanie w run21.

## Stan bazy elementów interaktywnych

Na `main` od e95aa798 (kod: b6649656, 65c032c4). Testy: `tests/unit/mechanisms.test.ts` (14), e2e roomScene, hazards,
mainMenu i hub 26/26 przed scaleniem. W przeglądarce sprawdzone na poligonie: zrzut ładunku, para, wyłącznik światła,
roleta, platforma z graczem, wybuch zbiornika; w run2: zrzut rzeźby, roleta z wejściem do sklepu i skrzynia zapasów.
Dogrywka: przełączników nie da się już użyć przez ścianę (bryła celowania wystawała za cienkie ściany; zgłoszone w run11,
dotyczyło większości map). Przegląd 129 przełączników na 32 mapach: od przodu działają wszystkie; zawór w run6 i górny
przycisk poligonu stały przodem do przeszkody i zostały przestawione.
Nieruszone: sterowanie mechanizmami przez wrogów (wrogowie ich nie używają).

## Etap 2: zmiany i oceny po

### run2: 6,5 → 8,3

- Każda kondygnacja ma własną posadzkę (kamień, terazzo, szachownica) i kolor listwy atrium (bursztyn, fiolet).
- Rzeźba „Nova” nad fontanną (model własny), trzy murale i plakaty na pustych ścianach, spocznikach i bokach schodów.
- Tapeta art deco zamiast granatowych kafli, strzałki podłogowe wskazują wyjście, ciemne tło za kratami atrap witryn.
- Ocena: bezsensy 1,8; detal 1,7; nastrój 1,8; czytelność 1,7; charakter 1,5 (razem 8,5).
- Do 9 brakuje: większej różnorodności fasad sklepów w długich pasażach i większej liczby motywów murali (dwa się powtarzają).
- Dogrywka: 8 punktów bez trasy wroga było prawdziwym bezpiecznym miejscem (wrogowie stali na punktach startu, 0 trafień
  w 60 s). Ławki dosunięte do donic, ławka mostka L2 po drugiej stronie: 0 punktów, także z podwójnym skokiem i zrywem.
- Dogrywka: podwójny skok ze zrywem z poręczy mostka L2 wynosił gracza przez świetlik na dach i poza mapę; świetlik ma kolizję.
- Druga dogrywka: tył parteru i piętro L2 były prawie czarne także po rozjarzeniu lamp. Motyw `mall`, jaśniejsza tapeta,
  słupy z lameli z neonowym kapitelem, lampy z tyłu. Wcześniej uczciwie ok. 7,8, teraz 8,3.

### run18: 7,0 → 8,5

- Pasy neonów i kolor lamperii osobno dla każdej strefy, neonowe godła, murale garnizonu, zapełnione narożniki.
- Silnik transportera na szynach suwnicy (własny model) do zrzucenia, para w łaźni, wybuch butli w kuchni, skrytka i zasilanie.
- Ocena: bezsensy 1,8; detal 1,7; nastrój 1,8; czytelność 1,7; charakter 1,5.
- Dogrywka: ring w siłowni bliżej bieżni, bez szczeliny niedostępnej dla wrogów.
- Druga dogrywka: ocena 8,5 była zawyżona (koordynator: 7–7,5, słusznie). Prawdziwa przebudowa „Garnizon 7, noc przed
  wymarszem”: kolos w suwnicy uzbrajania jako punkt centralny, osobne ściany, posadzka i sufit w każdej z 15 sal, 13 nowych
  modeli i 12 tekstur, osłony z wyposażenia, światło spod kloszy. Szczegóły: [run18.md](run18.md).
- Ocena po przebudowie, z 20 losowych punktów: 8,5. Do 9 brakuje: mniejszych pustych posadzek w kuchni i pralni,
  jaśniejszych ścian bocznych hali.

### run20: 7,0 → 8,5

- Błędy: kratka odpływu używana jako „plama” na ścianach (48 szarych prostokątów), graffiti na zabitych oknach,
  zawalisko na drugim piętrze z miejscem bez tras wrogów (zamurowane), ciemne korytarze przez lampy innych pięter w puli świateł.
- Pokoje mają historie: kuchnia, zbieracz neonów, parking wózków, pralnia, warsztat rowerowy, kino z telewizorów,
  biblioteka i pokój dzieci. Murale lisa i oczu.
- Ocena: bezsensy 1,8; detal 1,6; nastrój 1,8; czytelność 1,7; charakter 1,7.
- Do 9 brakuje: gęstszego wyposażenia pokoju startowego i dwóch pustych pokoi parteru.
- Druga dogrywka: Pełne tekstury tynku, tapet i parkietu; każda kondygnacja ma tynk innego koloru (zielony, niebieski,
  ochra: `STOREY_PLASTER`). Zawaliska odsunięte od drzwi o 35 cm, więcej gratów w najpustszych pokojach.

### run17: 7,5 → 8,6

- Szmaragdowa boazeria z mosiądzem w archiwum i na galerii, fioletowy neon obrysowuje dziedziniec krypty, reliefy strażników
  zamiast gołego muru za schodami, każda strefa ma własny kolor listwy.
- Skrytka archiwistki: globus w gabinecie odsuwa regał. Klatka laserowa wokół gabloty w Depozycie 0.
- Ocena: bezsensy 1,8; detal 1,7; nastrój 1,8; czytelność 1,7; charakter 1,8.
- Do 9 brakuje: wyposażenia środka krypty i cieplejszego światła w archiwum głównym.
- Druga dogrywka: Kamień, stal i boazeria pokazują teraz pełną teksturę (`albedo` w `arenaMaterials.json`); wcześniej
  był to płaski szary odcień. Hole i boki krypty dostały sarkofagi, katalogi i postumenty.

### run21: 7,5 → 8,3

- Każde mieszkanie ma kolor widoczny z korytarza (listwa nad drzwiami i w sypialni), klatka i wyjście dostały mural dziedzińca.
- Kuchenka z butlą przy wyjściu, zawór ogrzewania w korytarzu, bezpieczniki piętra, przeciążona podłoga w 74, lodówka z zapasami.
- Ocena: bezsensy 1,8; detal 1,7; nastrój 1,8; czytelność 1,6; charakter 1,7.
- Do 9 brakuje: dostępnego piątego mieszkania albo widoku przez balkon, bo mapa jest najmniejsza z całej puli.
- Druga dogrywka: Pełne tekstury lamperii i tapet oraz cztery murale z lampkami na gołych końcach korytarza i klatek.

### run22: 7,8 → 8,7

- Okładziny i neon pod stropem w ośmiu pomieszczeniach zamiast powtarzanego betonu w pasy.
- Trzy wielkie murale frachtu w hali i na placu, fioletowe i bursztynowe linie pod dachem.
- Mechanizmy: zrzut kontenera z suwnicy (`crane-drop`), wyłącznik świateł hali, zawór pary w technicznym, wyładowanie skrzyni ISKRA, zapas w skrzyni „TOP SECRET”.
- Drzwi startu i wyjścia bez szpar (`openingPad: 0`).
- Dogrywka: wnęki za wózkiem widłowym, regałem, biurkiem dyrektora i kontenerem zamknięte albo poszerzone.
- Druga dogrywka: Pełne tekstury betonu, blach i posadzek; okładziny `cmd_wall_navy`, `cmd_wall_lit`, `run7_bunker`
  zamiast gładkich farb.

### run26: 7,8 → 8,6

- Każde pomieszczenie ma własną okładzinę i neon; wcześniej wszystkie ściany były szare i miały białe plamy światła.
- Plamy: `cmd_wall_black` ma roughness 0,88 (wspólny z run22 i run24), a punkty światła zeszły 1,15 m pod strop. Skutek uboczny: 72 zgłoszenia `lampWithoutFixture` poziomu info, bo oprawa jest dalej niż 0,6 m.
- Światła pokoi bocznych działają tylko na swojej kondygnacji (`visibleFrom` y0/y1).
- Dogrywka: rzędy amfiteatru były zamknięte dla wrogów (fotele za blisko stopnia), gracz wskakiwał tam i strzelał bezkarnie.
  Fotele dosunięte do pulpitów o 0,3 m, wszystkie rzędy są połączone.
- Główny ekran sali dowodzenia: panorama miasta `run26_wall_city`.
- Mechanizmy: zgaszenie sali dowodzenia, przeciążenie holostołu, gaszenie halonem w serwerowni (strefa mrozu), lasery w wejściu do archiwum z wyłącznikiem, teczka ISKRA z zapasem.
- Druga dogrywka: Pełne tekstury ścian, posadzek i sufitów zamiast gładkich barw. Wyspy wyposażenia na środku dużych
  sal (`islands()`): recepcja, makiety miasta, ring, cewka, serwery, katalogi.

### run19: 8,3 → 9,0

- Błąd: żebra i szkło kopuły przechodziły przez środek obu śluz; teraz kończą się na obudowie śluzy.
- Śluzy: zamiast wypalonej białej płyty wręgi, ciemna lamperia, dysze odkażania, akta projektu Eden i ostrzeżenia.
- Tablice miały puste rewersy widoczne z wejścia; dwa terraria stały w lampach wzrostowych.
- Mechanizmy: jezioro pod prądem (dwie szafki), mgła chłodząca nad zachodnim kręgiem, tryb nocny, wisząca wyspa ogrodu do zrzucenia.
- Ocena: bezsensy 1,9; detal 1,8; nastrój 1,9; czytelność 1,6; charakter 1,8.
- Dogrywka: gracz oparty o skośną ścianę kopuły był poza zasięgiem wrogów (nawigacja liczy obrócone bryły obwiednią);
  ściana składa się teraz ze 144 krótkich odcinków. Dach śluzy pozwalał wyjść poza kopułę: zamknięty kolizją do 14 m.

### run27: 8,5 → 8,8

- Błąd wyglądu: „odpadnięta tapeta” była gładkim prostokątem i wyglądała jak pusta tablica; teraz postrzępione ubytki z tynkiem i listwami (`run27_peel_*`, proceduralne).
- Dzwon Echa nad sceną (własny model), gobeliny Kręgu na bokach sanktuarium.
- Mechanizmy: zrzut dzwonu (dwie dźwignie na portalu), Kamień rażący cały krąg, światła sali, fundusz sekty w ukrytej komorze.
- Ocena: bezsensy 1,8; detal 1,8; nastrój 1,9; czytelność 1,6; charakter 1,9.
- Dogrywka: przejście między rzędami foteli, za kasą foyer i przy materacach poszerzone; po posłaniu strażnika da się chodzić.
- Do poprawy: archiwum i korytarze są ciemne.
- Druga dogrywka: Adamaszek, okopcony tynk, boazeria i parkiet pokazują pełną teksturę. Mocniejsze lampy w korytarzach
  i foyer, gobeliny Kręgu.

### boss5: ocena 8,0 → 8,5

- **Bezpieczne miejsce na skałach:** w fazie 3 Kane nie miał żadnego wzorca dla gracza powyżej 3,2 m i stał bezczynnie.
  Teraz używa tam teleportu i deszczu kolców (`HIGH_PATTERNS` w `src/enemies/boss.ts`).
- **Przycięcia:** światło ostrza pochodzi z puli `src/render/steadyLights.ts`, więc zniknięcie bossa nie wymusza
  kompilacji shaderów (najdłuższa klatka po śmierci ok. 200 → 33 ms).
- Pudło drzwi na zboczu zniknęło już po wspólnej poprawce drzwi; sprawdzone na zrzucie z punktu startu.
- Walka: `bossDuelRooms.test.ts` przechodzi wszystkie fazy i wzorce z graczem na środku, przy krawędzi i na skałach.
- Dogrywka (8,4 → 8,5): prosta krawędź morza chmur na południu i wschodzie schowana w pasie mgły (`tuning.mountain.horizonHaze`),
  porosty na skałach mają fakturę granitu zamiast płaskich żółtych plam, murawa jaśniejsza, więc pole walki jest czytelniejsze.
- Do 9 brakuje: łagodnych krawędzi śniegu na skałach (z bliska widać ostre wielokąty) i obiektu przyciągającego wzrok na arenie.
- Bez elementów interaktywnych: dzika przyroda bez urządzeń, zgodnie ze zleceniem.
- Druga dogrywka: prosta krawędź murawy zamieniona w poszarpany skraj (`rimRelief`: garby, zęby i wyrwy do 1,9 m) z trawą
  aż po brzeg i nieregularnymi gromadami głazów, progów, śniegu i kosodrzewiny. Przedtem ocena była zawyżona.

### boss6: ocena 8,0 → 8,4

- **Zatrzymanie gry na ok. 4 s** przy pierwszym rozszczepieniu Twina i drugie po jego śmierci: połowa wnosiła własne
  światła, co kompilowało od nowa wszystkie shadery. Światła ostrzy mają teraz stałą liczbę; najdłuższa klatka
  walki to 50 ms, a po śmierci 67 ms.
- **Bezpieczne miejsce na stalagmitach:** Twin sięga gracza powyżej 3,2 m rzutem ostrzy, teleportem i rozszczepieniem.
- **Mechanizmy** (`_boss6Life.mjs`): trzy kępy stalaktytów z kryształami do zestrzelenia (zostają jako osłony), prąd
  w kałuży z dwóch skrzynek, agregat obozu gaszący światła na 6 s i ogłuszający Twina.
- **Światło:** girlanda nad środkiem oświetla pole walki; światła taśm LED słabsze i dalej od skały, bez przepaleń.
- Skrzynka przy bazie obrócona do kałuży: dźwignię zasłaniał stalagmit.
- Druga dogrywka: białe, poszarpane łaty na zachodniej ścianie robiło mocne światło taśmy LED 2,4 m od skały; stoi teraz
  4,2 m dalej i świeci słabiej, lampa składu nie przepala stalagmitów. Do 9 brakuje jaśniejszych planów w głębi komory.

## Poprawki wspólne znalezione przy mapach

- Tekstury ścian rozciągały się w smugi, gdy gracz stał bliżej niż ok. 0,6 m: próg `1e-12` w shaderze odrzucał normalną
  z pochodnych (`urbanMaterials.ts`, `materials.ts`). Dotyczyło wszystkich map i kryjówki.
- `visibleFrom` przyjmuje `y0`/`y1`, więc na mapach piętrowych lampy zza stropu nie zajmują ośmiu miejsc w puli.
