### Ogólna ocena tekstów (4 zdania)
Teksty kryjówki „Węzeł Kamienna” stoją na dobrym poziomie literackim: mają spójny, gęsty klimat cyberpunkowego podziemia (wilgoć, kradziony prąd z Kurogane, dym z beczki, kontrast między zalaną Niecką a korporacyjną „górą”), a główny wątek fabularny w kwestiach `afterMission` i `campaignLines` (Maszty → List przewozowy → Odlewnia / Brandt / Klasa K) jest napisany oszczędnie i z dużym ciężarem emocjonalnym. Wszystkie 23 postacie zachowują w pełni spójny rodzaj gramatyczny, a w plikach nie występują żadne zakazane nazwy własne z Gwiezdnych Wojen ani Superhot. Największym problemem jest rozjazd części nowych kwestii orientacyjnych z faktyczną geometrią i pozycjami NPC w `hideout.json` (zwłaszcza Grzesiek przeniesiony z barykady w portalu W na galerię południową `y = 5,5`, Paweł na galeriach wspominający nieistniejącą „gródź południową”, rozbieżność wysokości sklepienia 12 m vs 15 m i wysokości galerii 5,5 m, a także dwa różne imiona kota: „Węgielek” w dialogach kontra „KOT RYŚ” na ścianie). Dodatkowo ok. 25 kwestii przekracza limit ~160 znaków na jeden dymek napisów, a w kilku miejscach pojawiają się kalki składniowe (brak odmiany „Helixa” i „Neo-Ryd”, wołacz „Doktor,”, żargon „kliknięcia dają combo” / „na feedzie”) oraz powtarzane szablony zdań.

---

### 1. Błędy językowe (ortografia, interpunkcja, odmiana, rodzaj gramatyczny, kalki, nienaturalne frazy)

1. **`src/data/hub/npcs.pl.json` → `conversations[id="mira_tomasz_tarcze"].lines[0]` i `lines[1]`**
   - **Obecnie:** Mira: `"Tomasz, widziałeś kiedyś takich Tarczowników? Pełna balistyczna, sztywna jak wrota."` / Tomasz: `"Nie w Niecce. Kurogane trzymało ich na większą robotę. Skoro wyciągnęli je do portu, to coś tam jest cenne."`
   - **Problem:** Brak rzeczownika „tarcza” w pierwszym zdaniu Miry po rzeczowniku „Tarczowników” (błędna elipsa), w kwestii Tomasza zmiana rodzaju gramatycznego z męskoosobowego (`trzymało ich`) na niemęskoosobowy (`wyciągnęli je`) w sąsiednim zdaniu, oraz niezręczna składnia `"coś tam jest cenne"`.
   - **Poprawka:**
     - `lines[0].text`: `"Tomasz, widziałeś kiedyś takich Tarczowników? Pełna tarcza balistyczna, sztywna jak wrota."`
     - `lines[1].text`: `"Nie w Niecce. Kurogane trzymało ich na większą robotę. Skoro ściągnęli ich do portu, pilnują tam czegoś cennego."`

2. **`src/data/hub/npcs.pl.json` → `conversations[id="wolan_bajt_kaseta"].lines[0]`**
   - **Obecnie:** `"Doktor, ta kaseta z masztu ma numer partii Helixa. Pasuje do czegokolwiek, co pani widziała?"`
   - **Problem:** Kalka z ang. *"Doctor, ..."* (po polsku w zwrocie do kobiety z formą „pani” mówimy `"Pani doktor"` albo `"Doktor Wolan"`, jak Bajt robi w `wolan_bajt_night_shift.lines[0]`) oraz brak odmiany nazwy `"Helixa"` w dopełniaczu (w pozostałych kwestiach poprawnie: `"implanty Helixy"`, `"szyldzie Helixy"`).
   - **Poprawka:** `"Pani doktor, ta kaseta z masztu ma numer partii Helixy. Pasuje do czegokolwiek, co pani widziała?"`

3. **`src/data/hub/npcs.pl.json` → nieodmienione „Helixa” w dopełniaczu (5 kwestii)**
   - **`npcs[id="wolan"].reactions.afterMission["m01-maszty"][0]`**
     - **Obecnie:** `"Proszę pokazać tę kasetę, jeśli Bajt pozwoli. Oznaczenie Helixa na czujniku... Nie, nic. Później."`
     - **Poprawka:** `"Proszę pokazać tę kasetę, jeśli Bajt pozwoli. Oznaczenie Helixy na czujniku... Nie, nic. Później."`
   - **`npcs[id="bajt"].reactions.afterMission["m01-maszty"][1]`**
     - **Obecnie:** `"Czujnik Helixa w maszcie Kurogane. Nie wiem jeszcze, co to znaczy, ale mi się to nie podoba."`
     - **Poprawka:** `"Czujnik Helixy w maszcie Kurogane. Nie wiem jeszcze, co to znaczy, ale mi się to nie podoba."`
   - **`npcs[id="bajt"].reactions.afterMission["m03-list-przewozowy"][0]`**
     - **Obecnie:** `"Księgi wywozowe są u mnie. Co tydzień kontener chłodniczy, adresat: Zakład Kalibracji Helixa. „Ładunek biologiczny klasy K”. Nie chcę zgadywać, co jest w środku."`
     - **Poprawka (skrócona też poniżej 160 zn.):** `"Księgi wywozowe są u mnie. Co tydzień kontener chłodniczy do Zakładu Kalibracji Helixy. „Ładunek biologiczny klasy K”. Wolę nie zgadywać, co jest w środku."` (156 zn.)
   - **`npcs[id="bajt"].campaignLines[0].lines[0]` (`after: "m01-maszty"`)**
     - **Obecnie:** `"Rozebrałem moduł z masztu: przerobiony czujnik do badania implantów, na obudowie biała naklejka Helixa. Kurogane i Helixa pod jednym dachem, tylko po co?"`
     - **Poprawka:** `"Rozebrałem moduł z masztu: przerobiony czujnik do badania implantów, na obudowie biała naklejka Helixy. Kurogane i Helixa pod jednym dachem, tylko po co?"`
   - **`npcs[id="bajt"].campaignLines[2].lines[0]` (`after: "m06-odlewnia"`)**
     - **Obecnie:** `"Zrzut z Odlewni jest trzy razy większy niż mój dysk. Kontrakty Helixa, kamertony, Akord. Mam lekturę do końca zimy."`
     - **Poprawka:** `"Zrzut z Odlewni jest trzy razy większy niż mój dysk. Kontrakty Helixy, kamertony, Akord. Mam lekturę do końca zimy."`

4. **`src/data/hub/npcs.pl.json` → `npcs[id="nina"].lines[2]` (brak odmiany „Neo-Ryd”)**
   - **Obecnie:** `"Wszyscy tu wyglądają, jakby nieśli na plecach cały ciężar Neo-Ryd. Ktoś musi czasem włączyć głośniejszą płytę, inaczej oszalejemy od tego szumu pomp."`
   - **Problem:** Brak odmiany `"Neo-Ryd"` w dopełniaczu (dla porównania Szron w `reactions.victory[1]` poprawnie odmienia: `"kontroli nad Neo-Rydem"`).
   - **Poprawka:** `"Wszyscy tu wyglądają, jakby nieśli na plecach cały ciężar Neo-Rydu. Ktoś musi czasem włączyć głośniejszą płytę, inaczej oszalejemy od tego szumu pomp."`

5. **`src/data/hub/npcs.pl.json` → `npcs[id="szron"].reactions.afterMission["m06-odlewnia"][0]` (mianownik zamiast wołacza)**
   - **Obecnie:** `"Skreśliłem Huty na tablicy. Własną ręką, bo chciałem to zrobić sam. Idź odpocząć, Kurier."`
   - **Problem:** W całej grze (w tym u samego Szrona w `reactions.firstVisit[1]`) zwrot do gracza ma formę wołacza `"Kurierze"`.
   - **Poprawka:** `"Skreśliłem Huty na tablicy. Własną ręką, bo chciałem to zrobić sam. Idź odpocząć, Kurierze."`

6. **`src/data/hub/npcs.pl.json` → `npcs[id="witek"].lines[1]` (łamanie czwartej ściany: „kliknięcia dają combo”)**
   - **Obecnie:** `"Z ostrzem nie machaj na oślep — trzy szybkie kliknięcia dają combo, a przytrzymany ciężki cios rozbija tarcze. Doskok połączony z cięciem też potrafi otworzyć drogę."`
   - **Problem:** Weteran walk w klatkach mówi w świecie gry o „kliknięciach myszą” i ang. „combo” (oraz kwestia ma 165 zn.). W `reactions.victory[1]` ten sam Witek mówi naturalnie: `"o rytmie trzech cięć"`.
   - **Poprawka:** `"Z ostrzem nie machaj na oślep — trzy szybkie cięcia układają się w serię, a ciężki zamach rozbija tarcze. Doskok z cięciem też otworzy ci drogę."` (145 zn.)

7. **`src/data/hub/npcs.pl.json` → `npcs[id="bajt"].lines[1]` (kalka „Uwaga na feedzie”)**
   - **Obecnie:** `"Uwaga na feedzie: w sektorze latają drony zwiadowcze i siedzą snajperzy. Nie stój w miejscu, bo cię namierzą w sekundę."`
   - **Problem:** Niezręczna kalka `"Uwaga na feedzie"` (w pozostałych kwestiach Bajt używa naturalnych polskich odpowiedników: `"na łączach"`, `"w nasłuchu"`, `"na kanale"`).
   - **Poprawka:** `"Ruch w nasłuchu: w sektorze latają drony zwiadowcze i siedzą snajperzy. Nie stój w miejscu, bo cię namierzą w sekundę."`

8. **`src/data/hub/npcs.pl.json` → `npcs[id="stas"].lines[3]` (nienaturalny termin „magentowy” u dziecka)**
   - **Obecnie:** `"Widziałem u pani doktor na ekranie taki magentowy błysk — twój też tak świeci, jak robisz sztuczki Rezonansem?"`
   - **Problem:** Kilkuletni chłopiec używa technicznego określenia koloru `"magentowy"` żywcem z `AGENTS.md` (podczas gdy Ola mówi naturalnie o `"różowym błysku"`).
   - **Poprawka:** `"Widziałem u pani doktor na ekranie taki fioletowy błysk — twój też tak świeci, jak robisz sztuczki Rezonansem?"`

9. **`src/data/hub/npcs.pl.json` → `npcs[id="szron"].lines[0]` oraz `npcs[id="hela"].lines[2]` (wielka litera w „Poziom zagrożenia”)**
   - **Obecnie:** Szron: `"...Wyższy Poziom zagrożenia oznacza ostrzejszy ogień..."` / Hela: `"Na wyższym Poziomie zagrożenia w sektorze Kurogane..."`
   - **Problem:** Mechaniczne przeklejenie wielkiej litery z nagłówka w `docs/gdd.md` w środek zdania.
   - **Poprawka (Szron `lines[0]`):** `"Tablica jest aktualna. Wyższy poziom zagrożenia oznacza ostrzejszy ogień, ale i znacznie lepsze nagrody."`
   - **Poprawka (Hela `lines[2]`, skrócona też poniżej 160 zn.):** `"Przy wyższym poziomie zagrożenia w sektorze Kurogane robi się gęsto, więc nie zgrywaj bohatera na pusty brzuch. Nagrody nic ci nie dadzą, jak nie wrócisz."` (154 zn.)

10. **`src/data/hub/npcs.pl.json` → `npcs[id="mira"].reactions.death[2]` i `npcs[id="marek"].lines[2]` (slangowe „mody” / „mod” zamiast „moduły”)**
    - **Obecnie (Mira):** `"...Weź oddech i sprawdź mody, zanim ruszysz znów."`
    - **Poprawka (Mira):** `"Chłopaki z patrolu wyciągnęli cię w ostatniej chwili, choć rękojeść była cała osmalona. Weź oddech i sprawdź moduły, zanim ruszysz znów."`
    - **Obecnie (Marek `lines[2]`):** `"...Dobry mod zmienia zwykły pistolet w poważny argument."`
    - **Poprawka (Marek `lines[2]`):** `"Do każdej broni palnej wkręcisz dwa moduły — od Rykoszetu i Przebicia po Podpalenie czy Nadprzewodnik. Dobry moduł zmienia pistolet w poważny argument."`

11. **`src/data/hub/npcs.pl.json` → `conversations[id="tomasz_nina_dance"].lines[1]` (błąd logiczno-składniowy „zanim jeszcze mają siłę”)**
    - **Obecnie:** `"Moje kolana nadają się już tylko do siedzenia przy ogniu, Nina. Taniec zostaw młodym, zanim jeszcze mają siłę w nogach."`
    - **Problem:** Skrzyżowanie spójników `"póki jeszcze mają siłę"` i `"zanim stracą siłę"` dało niepoprawne `"zanim jeszcze mają siłę"`.
    - **Poprawka:** `"Moje kolana nadają się już tylko do siedzenia przy ogniu, Nina. Taniec zostaw młodym, póki jeszcze mają siłę w nogach."`

12. *(Dodatkowo w danych mapy)* **`src/data/hub/hideout.json` → `setPieces[kind="departureBoard"].rows[3]`**
    - **Obecnie:** `"ZAJEZDNIA         ODWOLANY"`
    - **Problem:** Brak polskiego znaku `Ł` (`ODWOLANY` zamiast `ODWOŁANY`), podczas gdy wszystkie inne napisy w `hideout.json` używają polskich znaków diakrytycznych.
    - **Poprawka:** `"ZAJEZDNIA         ODWOŁANY"`

---

### 2. Spójność ze światem (układ stacji metra, §4 NPC, sprzeczności z `hideout.json` i `gdd.md`)

1. **`src/data/hub/npcs.pl.json` → `npcs[id="grzes"].lines[0, 4, 5]` oraz `conversations[id="marek_grzes_tunnel"]` (pozycja Grześka: portal W vs galeria południowa `y = 5,5`)**
   - **Obecnie:** Grzesiek mówi: `"Siedzę przy reflektorze..."` (`lines[0]`), `"Reflektor na barykadzie grzeje lepiej niż kawa z bufetu..."` (`lines[4]`), `"Z mojego posterunku przy zachodnim portalu..."` (`lines[5]`), a w `marek_grzes_tunnel` rozmawia bezpośrednio z Markiem stojącym w hali biletowej S1 (`x: -24, z: 24.5, y: 0`).
   - **Problem:** W `docs/maps/hideout.md` §4 zapisano: *„Grzesiek przy portalu W [...] można przenieść Grześka na galerię z lornetką, jeśli silnik obsłuży NPC na poziomach”*, i w realizacji (`hideout.md` §9 oraz `hideout.json` linia 5402) Grzesiek stoi na **galerii południowej G1-S na wysokości `y = 5,5 m`** (`x: -24.5, z: 11.6`), wysoko nad peronem 2 i z dala od reflektora przy barykadzie. Ponadto od Marka w S1 dzieli go ściana podłużna hali i 5,5 m wysokości.
   - **Poprawka (dostosowująca kwestie Grześka do jego faktycznej pozycji na galerii nad zachodnim odcinkiem hali, z zachowaniem limitu <160 zn.):**
     - `grzes.lines[0]`: `"Spokojnie, Kurierze, z południowej galerii mam zachodnią barykadę jak na dłoni. Nasłuchuję, czy za portalem nie brzęczy któryś z dronów Kurogane."` (146 zn.)
     - `grzes.lines[4]`: `"Reflektor na dole przy barykadzie przecina cały tunel. Jak cokolwiek wyjdzie z mroku między kolumnami w niecce torów, zobaczę to z galerii pierwszy."` (149 zn.)
     - `grzes.lines[5]`: `"Z mojego posterunku na galerii mam na oku zachodni portal, oba pomosty przez tory i dziób martwego składu."` (106 zn.)

2. **`src/data/hub/npcs.pl.json` (`marek.lines[4]`, `stas.lines[5]`, `conversations[id="ola_stas_cat"]`) oraz `src/data/hub/props.pl.json` (`labels.petCat`) vs `src/data/hub/hideout.json` (`neonTexts` linia 5787) — sprzeczne imię kota: „Węgielek” vs „Ryś”**
   - **Obecnie:** W `npcs.pl.json` i `props.pl.json` kot stacyjny nazywa się **Węgielek** (`"Pogłaszcz Węgielka"`, `"zadomowił się Węgielek"`, `"Węgielek jest kotem całej stacji"`), natomiast w `docs/maps/hideout.md` §6 i `src/data/hub/hideout.json` napis kredą przy kryjówce dzieci brzmi `"KOT RYŚ KRÓL STACJI"`.
   - **Problem:** Dwa różne imiona tego samego kota w tej samej stacji.
   - **Poprawka:** Ujednolicić imię kota (np. zmienić napis w `hideout.json` na `"WĘGIELEK KRÓL STACJI"`, albo jeśli w `hideout.json` zostaje `"KOT RYŚ KRÓL STACJI"`, w `npcs.pl.json` `ola_stas_cat.lines[3]` dodać wyjaśnienie: `"Tomasz woła na niego Węgielek, a my ze Stasiem mówimy Ryś — król całej stacji!"`).

3. **`src/data/hub/npcs.pl.json` → `npcs[id="jarek"].lines[4]`, `npcs[id="iga"].lines[5]`, `npcs[id="nina"].lines[4]` (wysokość galerii 5,5 m vs sklepienia 12 m / 15 m)**
   - **Obecnie:**
     - Jarek `lines[4]`: `"Przeciągnąłem nowe skrętki wzdłuż galerii pod samym sklepieniem hali. Na dwunastu metrach wysokości nikt mi przynajmniej nie depcze po złączkach."`
     - Iga `lines[5]`: `"Muszę znów wejść na górną galerię i wymienić oprawy pod dwunastometrowym sklepieniem, zanim połowa hali utonie w półmroku."`
     - Nina `lines[4]`: `"W pasażu kiosków koło „Ostatniego Kursu” akustyka jest sto razy lepsza niż na głównej hali pod dwunastometrowym sklepieniem."`
   - **Problem:** Galerie znajdują się na wysokości **5,5 m** (o czym poprawnie mówią Paweł w `pawel.lines[4]`: `"Z galerii na pięciu i pół metra"` oraz Kuba w `kuba.lines[5]`: `"kładką na pięciu metrach"`), a nie na 12 metrach! Z kolei sklepienie w `hideout.json` (wg `hideout.md` §3.1 i §9) ma wierzchołek na **15 m** (podniesiony z pierwotnych 12 m z §2). Ponadto z galerii na 5,5 m Iga nie sięgnęłaby ręką do opraw pod szczytem sklepienia, lecz wymienia oprawy wzdłuż galerii.
   - **Poprawka:**
     - `jarek.lines[4]`: `"Przeciągnąłem nowe skrętki wzdłuż górnej galerii nad peronem. Pięć i pół metra nad ziemią nikt mi przynajmniej nie depcze po złączkach."` (135 zn.)
     - `iga.lines[5]`: `"Muszę znów wejść na górną galerię i wymienić oprawy nad peronem, zanim połowa hali pod sklepieniem utonie w półmroku."` (118 zn.)
     - `nina.lines[4]`: `"W pasażu kiosków koło „Ostatniego Kursu” akustyka jest sto razy lepsza niż w głównej hali pod wysokim sklepieniem."` (115 zn.)

4. **`src/data/hub/npcs.pl.json` → `npcs[id="pawel"].lines[0]` i `lines[2]` (pozostałości starego układu kryjówki: „gródź południowa”, „pordzewiałe drzwi”, hałas przy rozdzielni)**
   - **Obecnie:**
     - `pawel.lines[0]`: `"Zamek przy grodzi południowej sprawdzony, plomba nienaruszona. W tej komórce każdy powinien znać procedury alarmowe, inaczej skończymy jak poprzednie skrytki na obrzeżach."`
     - `pawel.lines[2]`: `"Obchodzę halę co czterdzieści minut, nawet jak Iga narzeka, że hałasuję butami przy rozdzielni. Dyscyplina trzyma nas przy życiu bardziej niż te pordzewiałe drzwi."`
   - **Problem:** W nowym układzie stacji metra nie ma żadnej „grodzi południowej” ani „pordzewiałych drzwi” (są łukowe przejścia do skrzydeł, zabarykadowany portal W i krata nad szybem schodów ruchomych S4). Co więcej, w `hideout.json` Paweł patroluje wyłącznie górne galerie i kładkę (`y = 5,5`), więc nie przechodzi obok rozdzielni Igi (N4, w głębi północnego skrzydła za korytarzem służbowym na `y = 0`).Obie kwestie przekraczają też 160 znaków.
   - **Poprawka:**
     - `pawel.lines[0]`: `"Barykada w zachodnim portalu sprawdzona, czujki nienaruszone. W tej komórce każdy musi znać procedury alarmowe, inaczej skończymy jak skrytki na obrzeżach."` (158 zn.)
     - `pawel.lines[2]`: `"Obchodzę galerie i kładkę co czterdzieści minut, nawet jak dudni po całej hali. Dyscyplina trzyma nas przy życiu bardziej niż worki z piaskiem w tunelu."` (153 zn.)

5. **`src/data/hub/npcs.pl.json` → `npcs[id="wolan"].lines[6]` (położenie Ściany zaginionych S5 względem Serwerowni S3)**
   - **Obecnie:** `"Zanim podejdziesz do terminala, spójrz czasem na ścianę zaginionych obok — przypomina, o kogo tu gramy."`
   - **Problem:** Wolan i terminal talentów znajdują się w zamkniętej Serwerowni S3 (`x: 8…22, z: 14…26`), natomiast Ściana zaginionych S5 (`x: -12…-4, z: 28…32`) to wnęka na tyłach Baru „Ostatni Kurs” S2, oddzielona od Serwerowni pełną ścianą. Określenie `"na ścianę zaginionych obok"` przy terminalu sugeruje, że znajduje się ona w tym samym pomieszczeniu.
   - **Poprawka:** `"Zanim podejdziesz do terminala, zajrzyj czasem do wnęki ze ścianą zaginionych za pasażem — przypomina, o kogo tu gramy."` (120 zn.)

6. **`src/data/hub/npcs.pl.json` → `npcs[id="rudy"].lines[2]` (położenie beczki Tomasza: w S2 Barze, a nie na drugim peronie)**
   - **Obecnie:** `"Na drugim peronie bywa chłodno, więc albo siadasz przy beczce Tomasza, albo bierzesz kieliszek ode mnie w „Ostatnim Kursie”. Obie opcje grzeją, tylko moja zostawia ciekawszy posmak."`
   - **Problem:** W nowym układzie (`hideout.md` §3.3, §4 i `hideout.json`) beczka Tomasza (`x: -10, z: 21.5`) stoi **wewnątrz** S2 Baru „Ostatni Kurs” (pasażu kiosków), kilka metrów od lady Rudego (`x: 2.5, z: 19.5`), o czym sam Rudy mówi w `lines[5]` (`"jak Nina podkręci szafę grającą, a Tomasz dorzuci do beczki, to w pasażu robi się całkiem domowo"`). Przeciwstawianie beczki Tomasza i „Ostatniego Kursu” to pozostałość po starym układzie (oraz kwestia ma 181 zn.).
   - **Poprawka:** `"Od peronu ciągnie chłodem, więc w „Ostatnim Kursie” albo grzejesz ręce przy beczce Tomasza, albo bierzesz kieliszek ode mnie. Moja opcja ma ciekawszy posmak."` (158 zn.)

7. **`src/data/hub/npcs.pl.json` → `npcs[id="ewa"].lines[0]` oraz `npcs[id="szron"].reactions.victory[0]` (odwrócona orientacja góra/dół)**
   - **Obecnie (Ewa `lines[0]`):** `"Jarek myśli, że z kradzionego kabla widać wszystko, a potem dziwi się, że na estakadzie stoją nowe maszty Kurogane. Zejdź na dół w deszczu, to pogadamy."`
   - **Obecnie (Szron `reactions.victory[0]`):** `"Zadanie wykonane, sektor oczyszczony — tak ma wyglądać każdy wypad. Zgłoś się do Miry z Danymi i szykuj do kolejnego zejścia."`
   - **Problem:** Kryjówka to podziemna stacja metra, z której na akcje, w deszcz i pod estakadę **wychodzi się na górę** (`na powierzchnię`), a nie „schodzi na dół”.
   - **Poprawka (Ewa `lines[0]`):** `"Jarek myśli, że z kradzionego kabla widać wszystko, a potem dziwi się, że na estakadzie stoją nowe maszty Kurogane. Wyjdź na górę w deszcz, to pogadamy."` (152 zn.)
   - **Poprawka (Szron `reactions.victory[0]`):** `"Zadanie wykonane, sektor oczyszczony — tak ma wyglądać każdy wypad. Zgłoś się do Miry z Danymi i szykuj do kolejnego wyjścia."` (126 zn.)

8. **`src/data/hub/npcs.pl.json` → `npcs[id="marek"].lines[2]` (liczba slotów modułów broni: 3 w dialogu vs 2 w `docs/gdd.md`)**
   - **Obecnie:** `"Do każdej broni palnej wkręcisz trzy moduły — od Rykoszetu i Przebicia po Podpalenie czy Nadprzewodnik. Dobry mod zmienia zwykły pistolet w poważny argument."`
   - **Problem:** `docs/gdd.md` §5 („Broń strzelecka”) określa: *„Docelowo 5–6 typów [...] i 2 sloty modułów”*.
   - **Poprawka:** `"Do każdej broni palnej wkręcisz dwa moduły — od Rykoszetu i Przebicia po Podpalenie czy Nadprzewodnik. Dobry moduł zmienia pistolet w poważny argument."` (153 zn.)

9. **`src/data/hub/npcs.pl.json` → `conversations[id="iga_szron_miska"].lines[2]` vs `npcs[id="szron"].reactions.afterMission["m06-odlewnia"][0]` (skreślenie Hut na tablicy vs na mapie)**
   - **Obecnie:** Iga mówi: `"Mapa sama się już nie odskreśli, kapitanie."`, podczas gdy Szron w `afterMission["m06-odlewnia"][0]` mówi: `"Skreśliłem Huty na tablicy"`, a w `hideout.json` (linia 5778) po misji `m06-odlewnia` pojawia się przekreślony napis `"HUTY PRZEKREŚLONE"` właśnie na tablicy odjazdów (`departureBoard`).
   - **Poprawka (`iga_szron_miska.lines[2].text`):** `"Tablica sama się już nie cofnie, kapitanie."`

---

### 3. Zakazane nazwy („Jedi”, „Sith”, „lightsaber”, „the Force”, Superhot i polskie odpowiedniki)

- **Weryfikacja:** W plikach `src/data/hub/npcs.pl.json`, `src/data/hub/events.pl.json` i `src/data/hub/props.pl.json` **nie występują** żadne zakazane nazwy (`Jedi`, `Sith`, `lightsaber`, `miecz świetlny`, `the Force`, `Superhot`). Konsekwentnie stosowane są nazwy własne świata gry: `ostrze plazmowe`, `Rezonans`, `Rezonanci`.
- **Drobne punkty graniczne (opcjonalne doprecyzowanie klimatu):**
  1. **`src/data/hub/npcs.pl.json` → `npcs[id="ola"].lines[2]`**
     - **Obecnie:** `"Jak urosnę, to nie będę nosić skrzynek jak Kuba, tylko wezmę świecące ostrze jak ty. Tylko Mira nie pozwala nam nawet dotknąć śrubokręta w warsztacie."`
     - **Uwaga:** `"świecące ostrze"` w ustach dziecka jest akceptowalne, ale bliskie skojarzeniu z „mieczem świetlnym” (w `ola_stas_game.lines[2]` Ola mówi już wprost `"ostrze plazmowe"`).
     - **Propozycja:** `"Jak urosnę, to nie będę nosić skrzynek jak Kuba, tylko wezmę ostrze plazmowe jak ty. Tylko Mira nie pozwala nam nawet dotknąć śrubokręta w warsztacie."`
  2. **`src/data/hub/npcs.pl.json` → `npcs[id="mira"].lines[0]` oraz `npcs[id="marek"].lines[1]`**
     - **Obecnie:** Mira: `"...W warsztacie odblokujesz nowe zabawki i moce."` / Marek: `"...Odblokujesz tam nie tylko nowe bronie i moce, ale też dodatkowe sloty na ekwipunek."`
     - **Uwaga:** Choć słowo `"moce"` (małą literą w lm.) jest dopuszczone w GDD jako nazwa kategorii mechaniki, w dialogu w świecie gry brzmi nieco „growo” obok terminu `Rezonans`.
     - **Propozycja (Mira `lines[0]`):** `"Nie dotykaj spawarki, chyba że chcesz zostać bez brwi. Masz Dane? W warsztacie odblokujesz nową broń i techniki Rezonansu."`
     - **Propozycja (Marek `lines[1]`):** `"Jeśli zbierasz Dane i Rdzenie z akcji, zajrzyj do wagonu Miry. Odblokujesz tam nowe bronie, techniki Rezonansu i dodatkowe sloty na ekwipunek."`

---

### 4. Ton (zróżnicowanie głosów postaci, kwestie płaskie lub powtarzające się prawie dosłownie)

1. **`src/data/hub/npcs.pl.json` → `npcs[id="mira"].reactions.afterMission` (trzykrotne dosłowne powtórzenie `"Siadaj, sprawdzę ostrze"` na końcu trzech kolejnych misji)**
   - **Obecnie:**
     - `m01-maszty[1]`: `"Z masztów zostały słupy i dym. Siadaj, sprawdzę ostrze, zanim się za bardzo przyzwyczai do deszczu."`
     - `m03-list-przewozowy[1]`: `"Jedna konsola, dziewięćdziesiąt sekund i cały port na głowie. Dobra robota. Siadaj, sprawdzę ostrze."`
     - `m06-odlewnia[0]`: `"Pancerz wspomagany, tarcza, uderzenie z góry. Dwa miesiące roboty dla normalnej brygady, a tu jedna noc. Siadaj, sprawdzę ostrze."`
   - **Poprawka (zróżnicowanie puent w `m03` i `m06`):**
     - `m03-list-przewozowy[1]`: `"Jedna konsola, dziewięćdziesiąt sekund i cały port na głowie. Dobra robota — kładź sprzęt na stół, przejrzę cewki."`
     - `m06-odlewnia[0]`: `"Pancerz wspomagany, tarcza, uderzenie z góry. Dwa miesiące roboty dla całej brygady, a tu jedna noc. Daj emiter, należy mu się przegląd."`

2. **`src/data/hub/npcs.pl.json` → `npcs[id="zofia"].lines[1]` i `lines[2]` vs `npcs[id="witek"].reactions.death[0]` i `death[1]` (Zofia mówi głosem instruktora walki i dubluje kwestie Witka)**
   - **Obecnie (Zofia):**
     - `lines[1]`: `"Jeśli zobaczysz czerwony promień lasera snajpera, nie czekaj na cud — masz niewiele ponad sekundę, żeby zejść z linii ognia albo przygotować blok."`
     - `lines[2]`: `"Kiedy wróg chwieje się z pulsującym znacznikiem, nie wahaj się podejść z ostrzem i wykończyć go z bliska. W sektorze nikt nie dostaje drugiej szansy za darmo."`
   - **Problem:** Sanitariuszka Zofia wygłasza dwie suche porady taktyczno-interfejsowe (`"z pulsującym znacznikiem"`, `"przygotować blok"`), które niemal dosłownie powtarzają kwestie instruktora walki Witka (`witek.reactions.death[0..1]`).
   - **Poprawka (przepisanie w głosie sanitariuszki, z zachowaniem wskazówki rozgrywkowej):**
     - `zofia.lines[1]`: `"Nie lubię wyciągać odłamków po postrzale snajpera. Jak zobaczysz na sobie czerwony promień lasera, masz ułamek sekundy na unik albo blok."` (138 zn.)
     - `zofia.lines[2]`: `"W sektorze nie ma miejsca na wahanie — gdy wróg chwieje się po ciosie, dobij go z bliska, zanim to ja będę musiała zszywać ciebie."` (131 zn.)

3. **`src/data/hub/npcs.pl.json` → `npcs[id="bogna"].lines[3]` (płaska kwestia-samouczek w ustach praczki, dublująca Mirę i Marka)**
   - **Obecnie:** `"Zanim wyjdziesz na górę, zajrzyj do warsztatu Miry i dobierz ekwipunek pod swój wypad. Dobre cerowanie nie zastąpi sprzętu, kiedy w sektorze zrobi się ciasno."`
   - **Problem:** Praczka Bogna nagle przemawia językiem komunikatu UI (`"zajrzyj do warsztatu Miry i dobierz ekwipunek pod swój wypad"` — niemal kalka z `mira.reactions.firstVisit[0]`).
   - **Poprawka:** `"Gruba dratwa zatrzyma wiatr, ale nie pocisk Kurogane. Zanim wyjdziesz na górę, weź od Miry z wagonu coś, w czym nie wrócisz do mnie w strzępach."` (147 zn.)

4. **`src/data/hub/npcs.pl.json` → `npcs[id="szron"].lines[5]`, `npcs[id="grzes"].lines[5]`, `npcs[id="pawel"].lines[4]` (trzy postacie używają identycznego szablonu zdania o swoim punkcie obserwacyjnym)**
   - **Obecnie:**
     - Szron `lines[5]`: `"Pod tą kładką na pierwszym peronie mam pełny wgląd w oba tory i wejścia ze skrzydeł. Nikt nie przejdzie przez halę bez meldunku."`
     - Grzesiek `lines[5]`: `"Z mojego posterunku przy zachodnim portalu mam na oku oba pomosty przez tory i dziób martwego składu."`
     - Paweł `lines[4]`: `"Z galerii na pięciu i pół metra mam pod kontrolą całą halę peronową, oba pomosty przez tory i wejścia do skrzydeł."`
   - **Problem:** Trzy kwestie zbudowane z tej samej sztancy: *"Z [miejsca] mam [pełny wgląd / na oku / pod kontrolą] [oba tory/pomosty i wejścia ze skrzydeł]"*.
   - **Poprawka (`pawel.lines[4]`):** `"Górne galerie i kładka na pięciu i pół metra wysokości dają czysty przegląd obu peronów. Z góry od razu widać, kto łamie regulamin."` (133 zn.)

5. **`src/data/hub/npcs.pl.json` → dosłowne autocytaty między `lines` a `conversations` (Tomasz, Teo, Iga)**
   - **Tomasz (`tomasz.lines[0]` vs `conversations[id="tomasz_nina_dance"].lines[3]`):** w obu pada identyczna fraza `"zanim korporacje odcięły nam niebo"`.
     - **Poprawka (`tomasz_nina_dance.lines[3].text`):** `"Ech, pamiętam dawne potańcówki tuż przy peronie, jeszcze przed wielką powodzią. Ktoś wtedy ciągnął prąd do głośników prosto z lamp."`
   - **Teo (`teo.lines[0]` vs `conversations[id="teo_old_trains"].lines[2]`):** w obu pada niemal identyczne `"peron drugi pachniał ozonem i smarem"` / `"Na drugim peronie pachniało wtedy smarem i ozonem"`.
     - **Poprawka (`teo_old_trains.lines[2].text`):** `"Na drugim peronie zawsze buczały wtedy transformatory, a ludzie z Hut przysypiali na ławkach po nocnej zmianie."`
   - **Mira (`mira.reactions.afterMission["m06-odlewnia"][1]` vs `mira.campaignLines[0].lines[0]`):** płaska, zdublowana z Helą i Igą kwestia `"Po Odlewni Szron mówi mniej. Pilnuj, żeby jadł."`
     - **Poprawka (`mira.campaignLines[0].lines[0]`):** `"Po Odlewni Szron całymi godzinami wpatruje się w tablicę odjazdów. Nawet do warsztatu nie zagląda."`

---

### 5. Długość (wszystkie kwestie przekraczające ok. 160 znaków — 24 kwestie w `src/data/hub/npcs.pl.json`)

*(W plikach `events.pl.json` i `props.pl.json` wszystkie kwestie mieszczą się bezpiecznie poniżej 120 znaków. Poniżej pełna lista wszystkich 24 kwestii przekraczających 160 znaków w `src/data/hub/npcs.pl.json` wraz z gotowymi skróconymi wersjami ≤ 158 znaków zachowującymi treść i ton postaci).*

1. **`npcs[id="bajt"].reactions.afterMission["m03-list-przewozowy"][0]` (161 zn.)**
   - **Obecnie:** `"Księgi wywozowe są u mnie. Co tydzień kontener chłodniczy, adresat: Zakład Kalibracji Helixa. „Ładunek biologiczny klasy K”. Nie chcę zgadywać, co jest w środku."`
   - **Poprawka (156 zn.):** `"Księgi wywozowe są u mnie. Co tydzień kontener chłodniczy do Zakładu Kalibracji Helixy. „Ładunek biologiczny klasy K”. Wolę nie zgadywać, co jest w środku."`

2. **`npcs[id="hela"].lines[0]` (172 zn.)**
   - **Obecnie:** `"Usiądź jak człowiek, Kurierze, na stojąco to ci nawet najlepszy bulion nie pójdzie w nogi. Kuba znów przytargał z targu więcej rzepy niż makaronu, ale głodny nie wyjdziesz."`
   - **Poprawka (154 zn.):** `"Usiądź jak człowiek, Kurierze, na stojąco bulion nie pójdzie ci w nogi. Kuba znów przytargał z targu więcej rzepy niż makaronu, ale głodny nie wyjdziesz."`

3. **`npcs[id="hela"].lines[1]` (168 zn.)**
   - **Obecnie:** `"W tym mieście wszyscy gonią za Danymi, a zapominają zjeść coś ciepłego. Zanim ruszysz na akcję, wejdź do tunelu na poligon — tam przynajmniej nikt nie strzela na ostro."`
   - **Poprawka (154 zn.):** `"Wszyscy gonią za Danymi, a zapominają zjeść coś ciepłego. Zanim ruszysz na akcję, zajrzyj do tunelu na poligon — tam przynajmniej nie strzelają na ostro."`

4. **`npcs[id="hela"].lines[2]` (169 zn.)**
   - **Obecnie:** `"Na wyższym Poziomie zagrożenia w sektorze Kurogane robi się naprawdę gęsto, więc nie zgrywaj bohatera na pusty brzuch. Większe nagrody nic ci nie dadzą, jak nie wrócisz."`
   - **Poprawka (154 zn.):** `"Przy wyższym poziomie zagrożenia w sektorze Kurogane robi się gęsto, więc nie zgrywaj bohatera na pusty brzuch. Nagrody nic ci nie dadzą, jak nie wrócisz."`

5. **`npcs[id="jarek"].lines[0]` (191 zn.)**
   - **Obecnie:** `"Słyszałeś? Na górze Orbis Grid znowu zmienił szyfry na kamerach przy estakadzie, a i tak trzy ulice dalej ciągną transmisję po starym kablu. Ludzie gadają, że sam Szron cię tu przyprowadził."`
   - **Poprawka (156 zn.):** `"Słyszałeś? Orbis zmienił szyfry na kamerach przy estakadzie, a trzy ulice dalej wciąż lecą po starym kablu. Ludzie gadają, że sam Szron cię tu przyprowadził."`

6. **`npcs[id="jarek"].lines[2]` (170 zn.)**
   - **Obecnie:** `"Podobno na rampie towarowej w Hutach zatrzymano kontener gołymi myślami — no, przynajmniej tak plotkują na targu pod estakadą. Ale cicho, przy Szronie nic nie słyszałeś."`
   - **Poprawka (153 zn.):** `"Podobno na rampie w Hutach zatrzymano kontener gołymi myślami — tak przynajmniej plotkują na targu pod estakadą. Tylko cicho, przy Szronie nic nie mówiłem."`

7. **`npcs[id="ewa"].lines[1]` (183 zn.)**
   - **Obecnie:** `"Drony zwiadowcze lecą teraz w parach nad kanałem zrzutowym, co cztery minuty robią nawrót przy starym szyldzie Helixy. Przynajmniej są punktualne, w przeciwieństwie do tutejszej kawy."`
   - **Poprawka (155 zn.):** `"Drony lecą teraz w parach nad kanałem i co cztery minuty zawracają przy starym szyldzie Helixy. Przynajmniej są punktualne, w przeciwieństwie do naszej kawy."`

8. **`npcs[id="lena"].lines[0]` (169 zn.)**
   - **Obecnie:** `"Dobrze cię widzieć po naszej stronie torów, Kurierze. Nocą w Niecce każdy słucha szumu pomp albo oficjalnych komunikatów Orbisu, więc puszczam im czasem coś prawdziwego."`
   - **Poprawka (155 zn.):** `"Dobrze cię widzieć, Kurierze. Nocą w Niecce ludzie słyszą tylko szum pomp i propagandę Orbisu, więc puszczam im w eter choć kilka minut prawdziwego głosu."`

9. **`npcs[id="lena"].lines[2]` (167 zn.)**
   - **Obecnie:** `"Ludzie w zalewowych kwartałach nie chcą wielkich haseł. Czasem wystarczy im usłyszeć w starym odbiorniku, że ktoś jeszcze nie złożył broni i nie sprzedał się Koalicji."`
   - **Poprawka (154 zn.):** `"Ludzie w zalewowych kwartałach nie chcą wielkich haseł. Wystarczy im usłyszeć w odbiorniku, że ktoś na dole jeszcze walczy i nie sprzedał się Koalicji."`

10. **`npcs[id="zofia"].lines[0]` (195 zn.)**
    - **Obecnie:** `"Pokaż ręce, zanim usiądziesz. W „darmowych” przychodniach Helixy Dynamics łatają ludziom rany tak, że po miesiącu i tak wracają po kolejną dawkę — u mnie dostaniesz zwykły bandaż i święty spokój."`
    - **Poprawka (156 zn.):** `"Pokaż ręce, zanim usiądziesz. W przychodniach Helixy łatają ludzi tak, by po miesiącu wrócili po kolejną dawkę — u mnie masz czysty bandaż i święty spokój."`

11. **`npcs[id="zofia"].lines[3]` (170 zn.)**
    - **Obecnie:** `"Wilgoć w Kamiennej nie pomaga nikomu, zwłaszcza starszym jak Teo. Dobrze, że Tomasz pilnuje ognia przy pasażu kiosków, bo bez tego połowa z nas dawno by się rozchorowała."`
    - **Poprawka (155 zn.):** `"Wilgoć w Kamiennej nie służy nikomu, zwłaszcza starszym jak Teo. Dobrze, że Tomasz pilnuje ognia w pasażu, bo bez tego połowa stacji dawno by się rozłożyła."`

12. **`npcs[id="zofia"].reactions.death[0]` (161 zn.)**
    - **Obecnie:** `"Nie ruszaj gwałtownie ramieniem, dopiero co założyłam ci świeży opatrunek i zszyłam rozcięcie. Gdyby patrol nie zdążył, leżałbyś pod ich lampami znacznie dłużej."`
    - **Poprawka (151 zn.):** `"Nie szarp ramieniem, dopiero co zszyłam rozcięcie i zmieniłam opatrunek. Gdyby patrol nie zdążył na czas, leżałbyś pod ich lampami znacznie dłużej."`

13. **`npcs[id="teo"].lines[1]` (177 zn.)**
    - **Obecnie:** `"Tunele za Kamienną ciągną się pod pół miasta, ale połowę zawalono, kiedy zamknęli linię. Jak zgaśnie światło, po samym echu poznasz, czy idziesz w stronę rzeki, czy pod fabryki."`
    - **Poprawka (156 zn.):** `"Tunele za Kamienną biegną pod całym miastem, choć połowę zawalono. Jak zgaśnie światło, po samym echu poznasz, czy idziesz w stronę rzeki, czy pod fabryki."`

14. **`npcs[id="iga"].lines[0]` (165 zn.)**
    - **Obecnie:** `"Nie stawaj na tym kablu, bo jeszcze nie zaizolowałam mostka. Ciągniemy lewy prąd z podstacji Kurogane, więc jak światło mrugnie, to znaczy, że znowu grzebią w sieci."`
    - **Poprawka (153 zn.):** `"Nie depcz po tym kablu, jeszcze nie zaizolowałam mostka. Ciągniemy lewy prąd z podstacji Kurogane — jak światło mrugnie, to znaczy, że grzebią w sieci."`

15. **`npcs[id="iga"].lines[2]` (166 zn.)**
    - **Obecnie:** `"Jak pompy w dolnym szybie staną na dwie godziny, to woda z południowego toru wejdzie nam aż na peron. Ale nie, według Miry ważniejsze jest strojenie kolejnego ostrza."`
    - **Poprawka (153 zn.):** `"Jak pompy w szybie staną na dwie godziny, woda z południowego toru wejdzie nam na peron. Ale według Miry ważniejsze jest przecież strojenie jej spawarki."`

16. **`npcs[id="marek"].lines[0]` (173 zn.)**
    - **Obecnie:** `"W hali biletowej nic nie leży za darmo — części za baterie, baterie za czyste filtry, wszystko ma swoją cenę. Nawet cisza, którą trzyma przy zachodniej barykadzie Grzesiek."`
    - **Poprawka (156 zn.):** `"W hali biletowej nic nie ma za darmo — części za baterie, baterie za filtry, wszystko ma cenę. Nawet spokój, którego z galerii nad peronem pilnuje Grzesiek."`

17. **`npcs[id="marek"].lines[4]` (167 zn.)**
    - **Obecnie:** `"Rozłożyłem kram między starymi bramkami a kasami za drugim peronem. Solidne okienka, tylko w jednej kasie biletowej zadomowił się Węgielek i nie daje położyć skrzynek."`
    - **Poprawka (154 zn.):** `"Rozłożyłem kram między bramkami a kasami za drugim peronem. Solidne okienka, tylko w jednej kasie zadomowił się Węgielek i nie daje postawić tam skrzynek."`

18. **`npcs[id="grzes"].lines[0]` (180 zn.)**
    - **Obecnie:** `"Spokojnie, Kurierze, za tą barykadą w zachodnim portalu nic się nie rusza bez mojej wiedzy. Siedzę przy reflektorze i słucham, czy nad kanałem nie brzęczy któryś z dronów Kurogane."`
    - **Poprawka (146 zn., spójna też z pozycją na galerii):** `"Spokojnie, Kurierze, z południowej galerii mam zachodnią barykadę jak na dłoni. Nasłuchuję, czy za portalem nie brzęczy któryś z dronów Kurogane."`

19. **`npcs[id="grzes"].lines[1]` (188 zn.)**
    - **Obecnie:** `"Wartowanie przy zachodnim tunelu to dziewięć godzin gapienia się w worki z piaskiem i wilgotny beton oraz jedna minuta, kiedy woda kapie w innym rytmie. Wtedy człowiek naprawdę się budzi."`
    - **Poprawka (156 zn.):** `"Warta przy zachodnim tunelu to dziewięć godzin gapienia się w worki z piaskiem i jedna minuta, gdy woda kapie w innym rytmie. Wtedy człowiek od razu trzeźwieje."`

20. **`npcs[id="grzes"].lines[2]` (181 zn.)**
    - **Obecnie:** `"Marek pilnuje swojego straganu w hali biletowej jak skarbca Orbisu, choć połowa tego złomu nie przetrwałaby jednego deszczu w Niecce. Ale nie mów mu, bo przestanie nosić mi suchary."`
    - **Poprawka (156 zn.):** `"Marek pilnuje straganu w hali biletowej jak skarbca Orbisu, choć połowa tego złomu nie przetrwałaby deszczu w Niecce. Tylko cicho, bo utnie mi przydział sucharów."`

21. **`npcs[id="rudy"].lines[2]` (181 zn.) i `npcs[id="rudy"].reactions.death[1]` (161 zn.)**
    - **Obecnie (`lines[2]`):** `"Na drugim peronie bywa chłodno, więc albo siadasz przy beczce Tomasza, albo bierzesz kieliszek ode mnie w „Ostatnim Kursie”. Obie opcje grzeją, tylko moja zostawia ciekawszy posmak."`
    - **Poprawka (`lines[2]`, 158 zn.):** `"Od peronu ciągnie chłodem, więc w „Ostatnim Kursie” albo grzejesz ręce przy beczce Tomasza, albo bierzesz kieliszek ode mnie. Moja opcja ma ciekawszy posmak."`
    - **Obecnie (`reactions.death[1]`):** `"Po takim zderzeniu z asfaltem nawet mój destylat wydałby ci się za łagodny. Dobrze, że nasi wyciągnęli cię w porę — następny kieliszek wypijemy już po wygranej."`
    - **Poprawka (`reactions.death[1]`, 151 zn.):** `"Po takim zderzeniu z asfaltem nawet mój bimber wydałby ci się łagodny. Dobrze, że nasi wyciągnęli cię w porę — następny kieliszek wypijemy po wygranej."`

22. **`npcs[id="witek"].lines[0]` (170 zn.), `lines[1]` (165 zn.) i `lines[3]` (170 zn.)**
    - **Obecnie (`lines[0]`):** `"W nielegalnych klatkach w Hutach szybko uczyłeś się, że siła bez rytmu to tylko krótsza droga na deski. Worek przynajmniej nie oddaje, ale też nie wybacza złej pracy nóg."`
    - **Poprawka (`lines[0]`, 155 zn.):** `"W klatkach w Hutach szybko pojmowałeś, że siła bez rytmu to prosta droga na deski. Worek przynajmniej nie oddaje, ale też nie wybacza kiepskiej pracy nóg."`
    - **Poprawka (`lines[1]`, 145 zn.):** `"Z ostrzem nie machaj na oślep — trzy szybkie cięcia układają się w serię, a ciężki zamach rozbija tarcze. Doskok z cięciem też otworzy ci drogę."`
    - **Obecnie (`lines[3]`):** `"Szron przysłał tu kiedyś dwóch rekrutów z górnych poziomów, którzy myśleli, że bójka to jak w reklamach Orbisu. Po dziesięciu minutach przy worku przestali się uśmiechać."`
    - **Poprawka (`lines[3]`, 153 zn.):** `"Szron przysłał tu kiedyś dwóch młodych z góry, którzy myśleli, że walka wygląda jak w reklamach Orbisu. Po dziesięciu minutach przy worku zrzedły im miny."`

23. **`npcs[id="kuba"].lines[1]` (169 zn.) oraz `npcs[id="pawel"].lines[0..2]` (171, 162, 163 zn.)**
    - **Obecnie (Kuba `lines[1]`):** `"Na targu pod estakadą znów podnieśli ceny za suchy prowiant, bo korporacyjni zamknęli boczny przejazd. Ale spróbuj powiedzieć o tym Heli, to cię odeśle z pustą skrzynią."`
    - **Poprawka (Kuba `lines[1]`, 154 zn.):** `"Na targu pod estakadą znów podnieśli ceny prowiantu, bo Kurogane zamknęło boczny przejazd. Ale spróbuj powiedzieć to Heli, a odeśle cię z pustą skrzynią."`
    - **Poprawka (Paweł `lines[0]`, 158 zn.):** `"Barykada w zachodnim portalu sprawdzona, czujki nienaruszone. W tej komórce każdy musi znać procedury alarmowe, inaczej skończymy jak skrytki na obrzeżach."`
    - **Obecnie (Paweł `lines[1]`):** `"Kapitan Szron mówi krótko i konkretnie, bo w ochronie nie ma czasu na wiersze. Gdyby wszyscy brali z niego przykład, mniej osób kręciłoby się bez celu po peronie."`
    - **Poprawka (Paweł `lines[1]`, 151 zn.):** `"Kapitan Szron mówi krótko i konkretnie, bo na służbie nie ma czasu na wiersze. Gdyby wszyscy brali z niego przykład, nikt nie włóczyłby się po peronie."`
    - **Poprawka (Paweł `lines[2]`, 153 zn.):** `"Obchodzę galerie i kładkę co czterdzieści minut, nawet jak dudni po całej hali. Dyscyplina trzyma nas przy życiu bardziej niż worki z piaskiem w tunelu."`

24. **`npcs[id="ola"].lines[1]` (162 zn.), `npcs[id="ola"].reactions.death[0]` (166 zn.) oraz `npcs[id="bogna"].lines[2]` (169 zn.)**
    - **Obecnie (Ola `lines[1]`):** `"Wiem, że nie wolno podchodzić do beczki Tomasza bez dorosłych, ale Stasiowi marzną ręce. Zresztą ze Stasiem pilnujemy pociągu, nawet jeśli już nigdy nie pojedzie."`
    - **Poprawka (Ola `lines[1]`, 151 zn.):** `"Wiem, że nie wolno podchodzić do beczki Tomasza bez dorosłych, ale Stasiowi marzną ręce. Zresztą pilnujemy razem pociągu, choć już nigdzie nie pojedzie."`
    - **Obecnie (Ola `reactions.death[0]`):** `"Wszyscy kazali nam ze Stasiem siedzieć cicho na końcu peronu, jak wracałeś z tunelu, ale już wyglądasz dużo lepiej. Przyniosłam ci stary bilet z pociągu na szczęście!"`
    - **Poprawka (Ola `reactions.death[0]`, 153 zn.):** `"Kazali nam ze Stasiem siedzieć cicho na peronie, jak wnosili cię z tunelu, ale już wyglądasz lepiej. Przyniosłam ci stary bilet z pociągu na szczęście!"`
    - **Obecnie (Bogna `lines[2]`):** `"Siedzę tu w jadłodajni nad stertą cudzego życia i ceruję, póki nitka trzyma. Tylko nie kładź mokrego płaszcza na świeżo zszytych rzeczach Feliksa, bo cię wygoni szydłem."`
    - **Poprawka (Bogna `lines[2]`, 154 zn.):** `"Siedzę w jadłodajni nad stertą cudzych ubrań i ceruję, póki nitka trzyma. Nie kładź tylko mokrego płaszcza na czystej robocie Feliksa, bo pogoni cię szydłem."`
