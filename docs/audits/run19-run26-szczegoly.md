# Audyt map run19–run26 (NEORYDER)

Metoda: `tools/levels/mapAudit.mjs` (auditMap) dla wszystkich ośmiu map, `npx vitest run tests/unit/mapAudit` (3 pliki, 177 testów zielone) i `run19…26Navigation.test.ts` (wszystkie zielone), zrzuty standardowe plus 6–7 dodatkowych ujęć na mapę w nietypowych miejscach, przegląd arkuszy i pojedynczych klatek w pełnej rozdzielczości. Zrzuty: `C:/Users/Gracjan/AppData/Local/Temp/claude/s/285688720861/scratchpad/audit/runNN/` (standard) i `.../audit/xNN/` (dodatkowe, prefiks `x`). Wynik auditMap w `.../audit/auto.json`, lista ostrzeżeń w `.../audit/warn.txt`.

Zastrzeżenia metody:
- Z-fighting i migotanie są ledwo widoczne na statycznych zrzutach, więc opieram się tu na regule `zFighting` z auditMap i oznaczam to jako „audyt, nie potwierdzone na zrzucie”.
- Zrzuty robione z komendą `god` i `kill all`, więc czerwone odłamki na podłodze to efekt zabicia wrogów, nie bug mapy. Pozy martwych NPC oceniane tylko pobieżnie.
- Zrzuty wykonałem własnym skryptem (`scratchpad/shots.mjs`) z tym samym kodem co `runNNShots.mjs`, plus filtr omijający niezatwierdzony plik `src/data/civilians/deadPoses.json` (drugi agent), który łamał walidację zod i uniemożliwiał start gry. To NIE jest bug map, ale dopóki ten plik jest w repo bez zmiany schematu, każdy `scene=room-test` pada z ZodError „WebGL2”.
- Baseline `tests/unit/mapAudit.baseline.json` dla run20 chowa 19 błędów `noCollisionLargeProp`, więc zielony test nie oznacza czystej mapy. Reszta map ma w baseline puste wpisy, ale audyt zwraca ostrzeżenia (poniżej).

---

## run19 — Biosfera Eden-7

**Ocena: 7,5/10.** Najlepiej czytelna z całego zestawu: szklana sfera z widokiem na miasto, jezioro z wodospadem, kładka, bujna roślinność, ścieżki. Nie ma tu błędów blokujących, ale jest kilka rzeczy poniżej 8: nasycone, płaskie jezioro, bardzo „klockowate” liście i gęste panele zieleni w bramach oraz nierówna jasność (kremowe belki i cokół w jasnym świetle obok ciemnych elementów).

Bugi (od najpoważniejszych):
1. **Wykryte przez audyt, niepotwierdzone wizualnie:** 440 `overlap` + 441 `modelInModel` względem `decor[2]` (`bio_dome`). Prawie na pewno to fałszywe alarmy od ogromnej obwiedni kopuły, ale mapa jest przez to „nieaudytowalna” – prawdziwe przenikanie roślin w ławki/lampy może się w tym ukryć. Plik: `tools/arenas/run/_run19Biosphere.mjs`, funkcja `jungle()`.
2. Dwie `decalFloating` na bramach: `decals[0]` (0, 4,6, −31,3) i `decals[1]` (0, 4,6, 31,3). Zrzut: `audit/run19/08-wyjscie.png`, `audit/run19/01-wejscie.png`, `audit/x19/x1-brama-gora.png` (sam napis „WYJŚCIE” wygląda poprawnie, więc to najpewniej drobny odstęp od ściany).
3. Spawny `spawnPoints[9]` (17, 0, −1) i `[10]` (−17, 0, −1) widoczne z wejścia (27°, 38 m) – wróg pojawia się na oczach gracza. Zrzut: `audit/x19/x6-spawn-wsch.png`.
4. Jezioro to jaskrawy, jednolity błękit z białymi odbiciami, odstaje od reszty. Zrzuty: `audit/x19/x6-spawn-wsch.png`, `audit/run19/14-kladka-dol.png`.
5. Płaska zieleń w ramach bramy i „klocki” zamiast liści (kostki na `x1-brama-gora.png`), słabo skalowane względem reszty.
6. Brak jakichkolwiek `signs` w danych (audyt: `emptyRoom`), stąd mapa jest bez tablic orientacyjnych poza modelami `bio_sign`.
7. Strefa za skałą wodospadu (0, −15,5) jest wnętrzem skały bez żadnego ujęcia „od środka”: gracz nie wejdzie, więc to tylko nota, `audit/x19/x2-za-skala.png`.
8. Teleport poza sferę (|r| > 33,6) pokazuje czarną pustkę pod miastem – gracz tam nie dojdzie (`audit/x19/` wcześniejsza próba, nie jest bugiem).

Poprawki do 8/10:
1. Przefiltrować audyt, wyłączyć `bio_dome` z reguł `overlap/modelInModel`, żeby zobaczyć prawdziwe kolizje roślin.
2. Zmatowić i przyciemnić wodę jeziora, dodać fale/pianę przy brzegu i wodospadzie.
3. Zastąpić „klockowe” panele zieleni w bramie prawdziwą fakturą (bio_wall) i dodać oświetlenie.
4. Ujednolicić belki szkieletu kopuły (część beżowa, część grafitowa) i przyciemnić cokół.
5. Przenieść spawny `[9]`, `[10]` poza linię widoku wejścia.

---

## run20 — Pustostan przy Kanałowej

**Ocena: 5,0/10.** Jest klimat, ale mapa jest zbyt ciemna: sufity prawie czarne, a gruz, deski i rumowiska renderują się jako cienkie czarne kontury bez wypełnienia („druciane” obiekty na pustym tle), przez co nie wiadomo, co jest przeszkodą. Do tego 19 modeli bez kolizji (ukrytych w baseline), 135 ostrzeżeń z-fighting i unoszące się żarówki.

Bugi:
1. **KRYTYCZNY: 19 błędów `noCollisionLargeProp`** – duże modele bez kolidera (gracz przechodzi przez nie): `pst_breach_2x2_2` w (−8, 0, −7), (16, 0, −8), (−2, 3,6, 7), (8, 3,6, 9), (16, 7,2, 8); `pst_breach_3x2_6` w (0, 3,6, −5,5), (−8, 7,2, −5,5); `pst_rubble_heap` w (−4, 3,6, −7,5); `ab_debris_pile` m.in. (14,3, 0, 5,8), (−4,9, 0, −7,9), (−18,1, 3,6, 0,8). Generator: `tools/arenas/run/_run20Squat.mjs`; przyczyna: baseline w `tests/unit/mapAudit.baseline.json` (`run20: {"noCollisionLargeProp": 19}`). Zrzut: `audit/x20/x5-gruzy-brak-kolizji.png`, `audit/run20/10-rumowisko-dol.png`.
2. **KRYTYCZNY: nieczytelne obiekty** – gruz, rumowiska, deski, łóżka i meble to czarne kontury bez wypełnienia na czarnym tle: `audit/run20/09-rumowisko-gora.png`, `11-zawalisko.png`, `19-s4-rampa.png`, `21-spiacy-parter.png`, `20-blokada.png`. Wygląda jak błąd materiału (modele `pst_*` w `_run20Models.mjs` bez albedo lub zbyt ciemne), nie jak decyzja artystyczna.
3. **135 `zFighting` (+4 info)** na ścianach korytarzy pięter: pary `blocks[13]`/`blocks[53]` z blokami ścian przy z = ±2,3, y = 3,6 i 7,2, m.in. (−4,5, 3,6, −2,3), (4, 3,6, −2,3), (12, 7,2, −2,3), (−7, 3,6, 2,3). Audyt, niepotwierdzone na statycznym zrzucie (`audit/x20/x3-sciana-zfight.png` – ściana wygląda spójnie).
4. **Unoszące się żarówki `pst_bulb`** (`floatingObject`/`modelFloating`): (−18, 10,4, 0), (−6, 10,4, 0), (8, 10,4, 0), (20, 10,4, 0), (−13,2, 3,2, 5), (−13,2, 10,4, 5) – wiszą pod nieistniejącym sufitem; na zrzutach widać samotny czarny drut: `audit/x20/x2-zarowki-sufit.png`, `audit/run20/08-pietro1.png`.
5. `collisionWithoutMesh` `blocks[199]` (−22,8, 1,6, 6,6) – niewidzialny kolider 2,4×3,2×2,4 pod biegiem schodów (`pst_flight`). Prawdopodobnie zamierzony kadłub schodów (są też `blocks[204]`, `[452]`), ale audyt go nie rozpoznaje.
6. `spawnTooClose` `spawnPoints[15]` (−4, 7,2, 7) 8 m od wejścia.
7. Przeciążenie świateł: 12 lokalnych (budżet przekroczony), `lampWithoutFixture` ×4.
8. `modelSunk` ×4: podstawa `pst_flight` wchodzi pod podłogę (−21,6, 0, 6,6), (−14,4, 3,6, 3,8), (12,4, 0, −7,1), (20, 3,6, 7,1).
9. Pomieszczenia N2/S1 mocno zielone/pomarańczowe z jednego źródła (`03-oboz`, `04-n2`, `13-s1-oboz`), reszta prawie czarna – brak rytmu oświetlenia.
10. NPC `squatterSlumped` (14, 3,6, −1,6) zwrócony twarzą do ściany `blocks[129]` (zamierzone „pod ścianą”, ale na zrzucie wygląda jak błąd).

Poprawki do 8/10:
1. Naprawić materiały modeli `pst_*` (gruz, deski, `ab_debris_pile`, rumowiska), żeby nie były czarne, i dodać im kolidery lub usunąć baseline 19 błędów.
2. Podnieść ogólną jasność korytarzy i pokoi (jedno słabe światło ciepłe/bursztynowe na pokój) oraz rozjaśnić sufity.
3. Usunąć lub zawiesić na suficie żarówki `pst_bulb`, dodać im obudowy.
4. Rozwiązać 135 z-fightingów (przesunąć powierzchnie o 1–2 cm lub scalić bloki).
5. Poprawić spawn `[15]` i rozłożyć światło dekoracyjne (zielony/fiolet) bardziej równomiernie.

---

## run21 — Blok przy Kwiatowej, 7. piętro

**Ocena: 7,0/10.** Najbardziej „dopracowane wnętrza” w zestawie: cztery mieszkania z tapetami, lamperią, łazienkami, akwarium, łóżkiem piętrowym, drzwiami z numerami. Obniżają ją ciemne pomieszczenie 71 (technik), meble stawiane na oknach i kilka problemów z geometrią/spawnem.

Bugi:
1. `spawnTooClose` + `spawnInView` `spawnPoints[0]` (−14, 0, 0) i `[10]` (−14, 0, 3) – 5,5 m i 2,5 m od wejścia, widoczne z niego. Dwa kolejne `spawnTooClose` `[1]` (−10, 0, 0), `[8]` (−9, 0, 3,5). Wróg pojawia się tuż przy graczu.
2. `darkCombatZone` `spawnPoints[2]` (−3, 0, 0) i `[3]` (3, 0, 0) – szacowane oświetlenie 0,027–0,032 w korytarzu. Zrzut: `audit/run21/21-noir-korytarz.png`.
3. 12 `zFighting` na futrynach drzwi: (−9, 1,1, ±1,5), (−7, 1,1, ±1,5), (7, 1,1, ±1,5), (9, 1,1, ±1,5), (−8, 2,3, −1,5). Audyt, niepotwierdzone na zrzucie `audit/x21/x1-futryna.png`.
4. 5 `modelInModel` (przenikające się meble): `decor[147]/[27]` (−11,4, 0,9, −3,6), `[167]/[40]` (4,6, 0,9, −4,1), `[207]/[66]` (4,6, 0,9, 2,9), `[244]/[91]` (11,2, 0,8, 4,5), `[233]/[41]` (4,7, 0, −5,2). Generator: `tools/arenas/run/_run21Block.mjs`. Zrzuty: `audit/x21/x2-przenikanie-71.png`, `x3-przenikanie-72.png`.
5. Regały z książkami stoją wprost na oknach (zasłaniają rolety), `audit/x21/x2-przenikanie-71.png`, `audit/run21/17-smart-2.png`, `14-rodzina-dziecko.png`.
6. Pomieszczenie 71 („gracz”) praktycznie czarne – dopiero kolejne ujęcia pokazują meble: `audit/run21/05-gracz.png`, `07-gracz-lazienka.png`, `22-kabina-71.png`.
7. Zielony tint ściany łazienki w 73 jest płaski i bez kafli (`audit/run21/15-rodzina-2.png`) przy bogatszych kaflach w 72/74.
8. Przeciążenie świateł: 14 lokalnych.
9. Rozmyte, płaskie „plamy światła” na ścianach łazienek zamiast opraw (`audit/run21/11-starsi-2.png`, `15-rodzina-2.png`).

Poprawki do 8/10:
1. Rozjaśnić 71 i korytarz (nocny, ale czytelny) oraz poprawić spawny przy wejściu.
2. Odsunąć regały od okien i poprawić 5 przenikających się mebli.
3. Dodać płytki w łazience 73 i prawdziwe oprawy zamiast plam światła.
4. Naprawić z-fighting futryn.
5. Dodać drugi wyraźny akcent świetlny w korytarzu (poza lampą w końcu), żeby zmniejszyć „tunelowe” wrażenie.

---

## run22 — Terminal transportowy Kurogane Arms

**Ocena: 6,5/10.** Duża, czytelna hala z suwnicami, dokami, kontenerami i napisami, spójna paleta czerń/żółć/zieleń. Ale mapa jest jednostajnie ciemna i szara, wiele pomieszczeń (techniczne, biuro, szatnia) jest pustych, a duże ciemne panele przy kamerze wyglądają jak niedokończone tyły mebli.

Bugi:
1. 4 `decalFloating` warn: `decals[0]` (6, 5,6, −23,8), `[13]` (−3, 2,7, 23,8), `[19]` (30, 2,2, 23,8), `[29]` (−29,2, 2,2, 9,8) + 3 info. Wizualnie (`audit/x22/x1-decal-n.png`, `x2-decal-s.png`, `x3-decal-s2.png`, `x4-decal-w.png`) logo i ISKRA wiszą przy ścianie, bez widocznych szpar; błąd marginalny.
2. Duże, jednolite granatowo-czarne płaszczyzny w pierwszym planie (tyły regałów/szaf bez tekstury): `audit/run22/09-techniczne.png`, `11-biuro.png` (lewa trzecia kadru). Plik: `tools/arenas/run/_run22Terminal.mjs`.
3. 2 `modelInModel` (przenikające się meble): `decor[110]/[105]` (3,9, 0, 15) (krzesło i skaner/taśma w kontroli przesyłek) i `decor[203]/[197]` (−27, 1,6, −23,1) – `audit/x22/x5-przenikanie.png`.
4. Przeciążenie świateł: 9 lokalnych, `lampWithoutFixture` ×10 (światło bez oprawy). Plamy bez źródła widać na `audit/run22/05-kontrola.png`, `08-operatorzy.png`.
5. `fallOff` blocks[22] (4,8, 0, −23,3), `doorToWall` ×2 (info).
6. Wrogowie z `terminalWorker` (3,6, 0, 15,3) i (−15,8, 0, 5,2) siedzą w krzesłach (OK), `terminalWorker` (−32,4, 0, 4,2) patrzy na biurko `off_executive_desk` (OK).
7. Obszary z tą samą „teksturą szarych płyt” bez wariantów: hala, kontrola, techniczne (`01-wejscie`, `09-techniczne`, `12-szatnia`) wyglądają powtarzalnie.

Poprawki do 8/10:
1. Podnieść jasność hal (high-bay lamp z realnymi oprawami i stożkami światła).
2. Dodać tekstury/etykiety na tyłach regałów i szaf (lub obrócić je przodem do gracza).
3. Zagęścić puste pokoje (techniczne, biuro, szatnia) rekwizytami i napisami.
4. Naprawić dwa przenikania i 4 odklejone naklejki.
5. Dodać oprawy do 10 lamp bez opraw.

---

## run23 — Podziemny czarny rynek

**Ocena: 6,0/10.** Klimat jest (lampiony, tagi, prycze, bar z piwem), ale całość to ciemny brąz z dużą ilością pustej podłogi, a sufity/ściany łukowe to mało czytelna czerń. Kilka pomieszczeń (magazyn, ukryte, zaplecze) wygląda na rzadko urządzone.

Bugi:
1. 5 `signFacingWall` (info): szyldy zasłonięte licem ściany w hali, `signs[1]` (−11,2, 3,3, −5,6), `[2]` (12,2, 3,3, −5,6), `[3]` (2,6, 3,1, −5,6), `[4]` (4,6, 3,2, 7,4), `[5]` (−0,2, 3,2, 7,4). Na zrzucie `audit/x23/x1-szyldy-hala.png` żadnego z nich nie widać, więc to realna utrata treści. Plik: `tools/arenas/run/_run23Market.mjs`.
2. 8 `decalFloating`: `decals[14]` (−20,4, 1,5, −21,8), `[19]` (17,6, 1,8, −21,8), `[22]` (27,8, 2, 9,6), `[29]` (−14,2, 1,4, −4), `[35]` (27,8, 1,4, −15), `[36]` (27,8, 1,7, −4), `[37]` (27,8, 1,1, 8), `[38]` (27,8, 1,4, 19). Wizualnie (`audit/x23/x3-decale-wsch.png`, `x4-decal-haker.png`) graffiti wygląda na ścianie, ale audyt wskazuje szczelinę.
3. 3 `modelInModel`: `decor[19]/[4]` (12,9, 0, −7), `[18]/[5]` (−12,8, 0, 8,6), `[41]/[39]` (−19,6, 1,2, −1,2) – kontenery/stragany wchodzą w siebie (`audit/x23/x2-przenikanie.png`).
4. NPC `squatterSlumped` (26,9, 0, 13,4) siedzi w skrzyniach `city_crates` i patrzy w ich ścianę (`block232`/`decor150`) – obiekt nachodzi na NPC.
5. `darkCombatZone` `spawnPoints[4]` (−12, 0, 4) 0,106; `spawnTooClose`+`spawnInView` `[17]` (−20, 0, 16) 3,2 m od wejścia.
6. Przeciążenie świateł: 9 lokalnych, `lampWithoutFixture` ×17.
7. Zejście (`audit/run23/07-zejscie.png`) to pusta, ciemna hala ze schodami i jedną beczką; gołe ściany.
8. Zbyt wielki, pusty „łuk” sufitu (`audit/x23/x6-luk-sufit.png`), ledwo oświetlony.

Poprawki do 8/10:
1. Rozjaśnić podłogę i ściany (cieplejsze, rozproszone światło poza lampionami), pokazać łukowe żebra.
2. Odkryć 5 zasłoniętych szyldów (przesunąć lub obrócić).
3. Zagęścić zejście, magazyn i zaplecze.
4. Poprawić przenikanie straganów i NPC w skrzyniach.
5. Wyrównać światła (17 lamp bez opraw) i zredukować spawn `[17]`.

---

## run24 — Luksusowy kompleks mieszkalny

**Ocena: 5,5/10.** Panorama miasta za szybą i fragmenty (obrazy, lamp) wyglądają dobrze, ale dominują czarne sufity i ściany, duże puste pokoje, jedna jaskrawa pusta płaszczyzna i odwrócony napis w recepcji. Ciemniejsza i ubogo wypełniona niż pozostałe wnętrza.

Bugi:
1. **KRYTYCZNY (wizualny): lustrzany napis „YOUR HOME IS YOUR PRISON”** w recepcji – `decals[0]` (5, 2,4, 8,32), tekstura `lux_tv_prison`, `yaw = π` jest zwrócony w stronę holu (północ), a gracz widzi go z recepcji (południe), więc tekst jest odbity. W penthousie (`decals[3]` z tym samym yaw) tekst czyta się poprawnie, bo ta ściana jest widziana z północy. Poprawka: yaw 0 (jak `decals[17]` na tej samej ścianie). Generator: `tools/arenas/run/_run24Residence.mjs`. Zrzuty: `audit/x24/x1-decal-szyld.png`, `audit/run24/01-recepcja.png`; poprawny przykład: `audit/x24/x2-decal-penthouse.png`. Powiązane: `signFacingWall` `signs[1]` neon (5, 3,4, 8,32) zasłonięty (0,17 m) – ten sam błąd strony.
2. **KRYTYCZNY (wizualny): pusty, jaskrawofioletowy ekran** w strefie wspólnej (przy standardowym `audit/run24/09-wspolna.png`) – płaska płaszczyzna bez tekstury, która zalewa pokój fioletowym światłem; wygląda jak niewgrany placeholder.
3. 4 `decalFloating` + 1 info: `decals[0]` (5, 2,4, 8,3), `[3]` (−22,4, 1,7, −6,5), `[10]` (29,8, 1,2, 4,6), `[18]` (21,3, 0,8, 18,6).
4. 6 `zFighting` + 2 info na ścianach/sufitach: (−4,4, 0,1, −19,9), (19, 3,6, −20), (−30, 3,6, 14), (30, 3,6, −13), (30, 3,6, 14), (−19, 3,6, −20). Audyt.
5. Spawn: `spawnInView` `[0]` (−3, 0, 0) i `[1]` (4, 0, −2) widoczne z wejścia (10°/12°, 17–19 m); `spawnTooClose`+`spawnInView` `[13]` (0, 0, 12) 5 m od wejścia.
6. Czarne sufity i wąskie „drewnopodobne” czarne ściany w większości pomieszczeń (`audit/run24/01-recepcja.png`, `05-kawalerka.png`, `13-administracja.png`), brak widocznej tekstury i szczegółów w górnej połowie kadru.
7. Źródła światła jako białe „kropelki/płomyki” (prześwietlone sprite’y) przy listwach: `audit/run24/01-recepcja.png`, `03-penthouse.png`, `04-penthouse-okno.png`, `11-techniczne.png`.
8. Pomieszczenia (recepcja, korytarz, kawalerka) bardzo puste, kilka sztuk mebli na ok. 150 m² (`audit/run24/12-korytarz.png`, `05-kawalerka.png`).
9. Przeciążenie świateł: 9 lokalnych, `lampWithoutFixture` ×3.

Poprawki do 8/10:
1. Poprawić yaw `decals[0]` (i neonu `signs[1]`) w recepcji.
2. Wgrać treść (lub usunąć) na pusty fioletowy ekran w strefie wspólnej.
3. Rozjaśnić sufity i ściany (dodać oświetlenie pośrednie/tekstury) oraz zredukować „czarne boksy”.
4. Zagęścić recepcję, korytarz i kawalerkę meblami i rekwizytami.
5. Zamienić prześwietlone sprite’y lamp na prawdziwe oprawy.

---

## run25 — Centrum badań biologicznych

**Ocena: 6,0/10.** Biało-szare laboratorium z heksagonalnym motywem podłogi czyta się dobrze, a szklarnia z roślinami i zbiorniki w sali hodowli to ciekawy pomysł. Ale zbiornik to płaski turkusowy prostokąt, sufity i górne połowy ścian są czarną pustką, a sale są rzadko urządzone.

Bugi:
1. **KRYTYCZNY (wizualny): zbiornik `growth-culture`** (21, 1,8, −12,6; pole `aquariums`) renderuje się jako płaski turkusowy panel z jedną roślinką/koralem, bez objętości, kłębiących się organizmów (meduzy i ławica) ani szyby – `audit/x25/x1-niewidzialny-a.png`, `x2-niewidzialny-b.png`, `audit/run25/14-hodowla-zbiornik.png`. Wokół niego stoi niewidzialny kolider `blocks[202]` 3,2×3,6×2,2 (audyt: `collisionWithoutMesh`; to proxy akwarium, więc kolizja jest zamierzona, ale bez widocznej obudowy gracz uderza w „powietrze”).
2. 8 `decalFloating` + 1 info: `decals[2]` (−27,8, 2,2, 12), `[3]` (−20,5, 1,4, 8,5), `[4]` (−12,6, 0,8, 18,7), `[8]` (13,4, 1,2, 8,5), `[11]` (12, 1,7, −5,8), `[13]` (27,8, 1,6, −0,6), `[14]` (−16, 3,4, −19,8), `[15]` (27,8, 2,2, −7,8). Wizualnie nie widać odklejenia (`audit/x25/x4-decale-wsch.png`, `x5-decal-prob.png`).
3. `modelInModel` `decor[51]/[49]` (−22, 0, −5,6) (+1 info): przenikanie w zapleczu technicznym (`audit/x25/x3-przenikanie.png`).
4. Czarne sufity i górne części ścian: `audit/run25/02-hol-polnoc.png`, `03-komorkowa.png`, `05-magazyn.png`, `audit/x25/x6-sufit-hodowli.png` (sufit czarny z jedną lampą; zamiast płyt akustycznych).
5. Heksagonalny wzór podłogi bardzo duży i powtarzalny (`audit/run25/01-hol.png`, `06-kwarantanna.png`, `08-probki.png`).
6. Korzenie/liny roślin jako cienkie, jaskrawozielone linie leżące na podłodze (`audit/x25/x3-przenikanie.png`, `audit/run25/12-szklarnia-srodek.png`).
7. Sala hodowli (`audit/run25/13-hodowla.png`) prawie pusta poza dwoma kapsułami; „rząd kapsuł” z opisu docs/maps/run25.md niewidoczny.
8. `spawnTooClose` `spawnPoints[0]` (−3, 0, 10) 7,6 m od wejścia; `lampWithoutFixture` ×2.
9. Kolor: duże zielone/fluorescencyjne panele na ścianach (`audit/run25/05-magazyn.png`, `09-obserwacja.png`) zbliżone do kolorów stref gracza/wroga, ale mieszczą się w zielonej palecie Neon Noir.

Poprawki do 8/10:
1. Zbiornik wyrenderować jako trójwymiarowy szklany walec ze zwierzętami (system akwarium) i widoczną obudową.
2. Zastąpić czarne sufity widocznymi płytami (świecące listwy, struktura).
3. Zmniejszyć skalę heksagonalnego wzoru podłogi i dodać wariant.
4. Zagęścić salę hodowli (rząd kapsuł) i szklarnię.
5. Uporządkować cienkie korzenie (grubsze, w modelu zamiast linii) i odklejone naklejki.

---

## run26 — Tajne centrum dowodzenia Kurogane Arms

**Ocena: 7,0/10.** Najlepsze ujęcia w zestawie: sala dowodzenia z amfiteatrem, hologramem, ekranami i listwami LED (`audit/run26/06-schody.png`, `07-sala-podest.png`), czytelna palety bursztyn/błękit/zieleń. Gorzej z zapleczem: ciemne, puste biura i archiwum, 92 światła, 37 lamp bez opraw.

Bugi:
1. **Przeciążenie świateł: 92** (budżet całej mapy), plus 15 lokalnych w sali dowodzenia (−20, 0, 2) i 92 w (0, 0, 19) – ryzyko wydajności na słabszym GPU (audyt: `lightBudget`). Generator: `tools/arenas/run/_run26Command.mjs`.
2. 37 `lampWithoutFixture`: światła bez widocznych opraw, widoczne jako prześwietlone owalne „plamy” przy sufitach: `audit/run26/01-hol.png`, `02-recepcja.png`, `audit/x26/x2-odprawy-narozn.png`, `x4-pod-schodami.png`.
3. `spawnInView` `spawnPoints[14]` (14, −4,8, −2) widoczny z wejścia (34°, 25,7 m), `spawnTooClose` `[0]` (−6, 0, 14,5) 7,5 m i `[1]` (6, 0, 16) 6,7 m.
4. `fallOff` `blocks[23]` (−20,8, −4,8, 3,3) – niezabezpieczona krawędź podłogi serwerowni (zrzut `audit/x26/x1-krawedz-serwerowni.png` nie pokazuje dziury, ale brak dolnego podestu).
5. `modelInModel` `decor[214]` (−28,6, 0, 21,2) (+2 info) – przenikanie w sali odpraw (`audit/x26/x2-odprawy-narozn.png`).
6. Zaplecze zbyt ciemne i puste: `audit/run26/17-serwerownia.png`, `19-archiwum.png`, `20-sekretne-przejscie.png`, `28-operacja-archiwum.png`; „bardzo ciemne” archiwum, wręcz ślepa ściana (`audit/run26/20-sekretne-przejscie.png`).
7. Małe, ale widoczne: dryfujące niebieskie kule/iskry w serwerowni (`audit/run26/21-serwery-ukryte.png`) bez źródła.
8. Biuro dowódcy i operatorzy: duże puste podłogi i jasne okręgi światła „na podłodze” (`audit/run26/25-biurko-dowodcy.png`, `27-notatka-iskry.png`).
9. Dolne ujęcia pod balustradą pokazują dużo gładkiej niebieskiej posadzki i dwa białe „reflektory” bez źródła (`audit/x26/x6-pod-balustrada.png`).
10. `fallOff` blocks[11] (−21,2, 0, −21,3) – wyjście (info).

Poprawki do 8/10:
1. Zredukować światła z 92 (grupować, zastąpić emisyjnymi mesh) i dodać oprawy do 37 lamp.
2. Rozjaśnić i urządzić zaplecze (serwerownia, archiwum, komunikacja), usunąć ślepe ściany.
3. Poprawić spawny wejściowe i `[14]`.
4. Usunąć przenikanie w sali odpraw.
5. Zamienić jasne plamy światła na podłodze na kontrolowane stożki.

---

## Tabela zbiorcza

| Mapa | Ocena | Bugi krytyczne | Uwagi |
|---|---|---|---|
| run19 | 7,5 | 0 | 441 fałszywych alarmów audytu (kopuła), 2 naklejki, spawny w widoku |
| run20 | 5,0 | 2 | 19 modeli bez kolizji w baseline, czarne kontury gruzu, 135 z-fightów, wiszące żarówki |
| run21 | 7,0 | 0 | spawny przy wejściu, ciemne 71, 5 przenikań, regały na oknach |
| run22 | 6,5 | 0 | ciemno i jednostajnie, tyły szaf jako czarne płaszczyzny, 4 naklejki |
| run23 | 6,0 | 0 | 5 szyldów zasłoniętych, 8 naklejek, pusto i ciemno, NPC w skrzyniach |
| run24 | 5,5 | 2 | lustrzany napis w recepcji, pusty fioletowy ekran, czarne sufity |
| run25 | 6,0 | 1 | płaski zbiornik, czarne sufity, 8 naklejek |
| run26 | 7,0 | 0 | 92 światła, 37 lamp bez opraw, ciemne zaplecze |

Pięć najpoważniejszych bugów ze wszystkich map:
1. run20: 19 dużych modeli bez kolidera (gruz `ab_debris_pile`, `pst_breach_*`, `pst_rubble_heap`) przepuszcza gracza; baseline ukrywa je w teście (`tests/unit/mapAudit.baseline.json`).
2. run20: gruz, deski i rumowiska renderują się jako czarne kontury bez wypełnienia na czarnym tle (materiały `pst_*`), a całość jest za ciemna.
3. run24: lustrzany napis „YOUR HOME IS YOUR PRISON” w recepcji – `decals[0]` z `yaw = π` powinien być 0.
4. run24: pusty, jaskrawofioletowy ekran w strefie wspólnej zalewa pokój światłem.
5. run25: zbiornik `growth-culture` jako płaski turkusowy panel bez objętości i niewidzialny kolider wokół.

Uwagi pozaoceniowe:
- Nie znalazłem kolorów zakazanych w otoczeniu (czerwień, magenta, cyan) w samych pomieszczeniach; czerwone elementy w kadrach to odłamki zabitych wrogów (efekt `kill all`), a cyan to ostrze i HUD.
- Wątpliwe: duże fiolet/purpura w run24 (09-wspolna) jest bliska magency (Rezonans), ale jest to neon fiolet z palety; warto sprawdzić wartość tintu ekranu.
- Pozy martwych NPC oceniane pobieżnie (zgodnie z poleceniem): leżą płasko, część zlewa się z podłogą (czarne sylwetki w run20/21).
- Kontrola przez `npm test` nie wykryła żadnego z wyżej wymienionych bugów wizualnych (lustrzany napis, puste ekrany, płaski zbiornik, czarne rekwizyty), czyli testy nawigacji i audyt są potrzebne, ale niewystarczające.
