# run27 — Siedziba Kręgu Echa

Tajna siedziba sekty Rezonantów „Krąg Echa”, która chce przejąć świat i zniszczyć zarówno Kurogane Arms, jak i ruch oporu ISKRA. Opuszczona kamienica z dawnym teatrem: z zewnątrz ruina, okna i część przejść zabite deskami, przejścia przez wyłamane deski; w głębi zadbane, mroczne sanktuarium. Paleta: głęboki fiolet i indygo, bursztyn świec, ciepła biel; zimne światło miasta tylko w szparach zabitych okien (czerwień, cyan i magenta wykluczone). Generator: `tools/arenas/run/run27.mjs`, bryła i wyposażenie `_run27Sect.mjs` (bez nowych modeli: `pst_*`, `blk_*`, `vlt_*`, `res_*`, `bw_*`, `dc_*`, `met_*` itd.; deski to bryły z materiałem `ech_boards`). Tekstury Codexa `ech_*` (powierzchnie, ekran, plakaty). Pogoda i motyw `sectHideout` (bez opadów, kurz, hemi 1,85). Bez żywych NPC: siedziba jest opuszczona. Zostały dwa ciała wyznawców (`echoCorpse`, `state: dead`, `bloodless`: leżą od pierwszej klatki, bez reakcji i bez plamy krwi), jedno przed pustym tronem w ukrytej komorze, drugie u stóp Kamienia; obok każdego przewrócony kubek z ciemną plamą (`blk_mug`, `blk_stain`) i zgaszone świeczki.

Jedna kondygnacja (podłoga y = 0, wysokość 3,6 m), sanktuarium-sala teatralna 7,5 m ze sceną (y = 1,0). Granice x −20…20, z −20…20; wejście od południa (x = 0, brama), wyjście w północnej ścianie biblioteki (x = 15).

## Układ (X na wschód, Z na południe)
| Pomieszczenie | Rzut | Treść |
|---|---|---|
| Brama kamienicy | x −6…6, z 10…20 | ruina: gruz, wózek, rower, kanapa, liczniki, graffiti, zabite okna; skrytki pocztowe ze stosem listów do Kane'a; przejście do foyer zabite deskami z napisem NIE WCHODZIĆ — ECHO SŁUCHA; neon OPEN |
| Korytarze zachodni i wschodni | x ∓10,5…∓6, z 0…20 | ruina, kaloryfery, gruz, odwrócony stół; świeczki sekty znaczą drogę; atrapa zabitych drzwi do ukrytej komory |
| Foyer dawnego teatru | x −6…6, z 0…10 | „recepcja” sekty: kasa biletowa, wieszak z szatami, liny, dywan, manifest, plakat werbunkowy, martwy neon KARAOKE |
| Sanktuarium | x −9,5…9,5, z −20…0 | krąg rytualny (`ech_sigil`), Kamień w kołysce rezonansowej pod pierścieniem światła, pufy w kręgu, ciało wyznawcy u stóp Kamienia, scena z portalem i kotarami, mównica, tron, wielki manifest, loże, sztandary, fotele teatralne |
| Pokój planowania | x −20…−9,5, z −20…−10 | stół z pizzą, „Plan przejęcia świata” (budżet 12 kredytów + pizza), whiteboard „JAK PRZEJĄĆ ŚWIAT v14” z krokiem 3 „???”, przekreślona ISKRA, cel Kurogane, globus |
| Pokój nasłuchu | x −20…−9,5, z −10…0 | stosy kineskopów z `ech_screen_feeds`, biurko hakera, radio, słuchawki, antena, kable, iskrzące przewody |
| Kuchnia sekty | x −20…−10,5, z 0…10 | blaty, lodówka, zlew, wieża brudnych talerzy, stos pudełek po pizzy, grafik dyżurów (Twin pilnuje Kamienia dwa razy, Kane nie przyszedł na zmywanie) |
| Ukryta komora | x −20…−10,5, z 10…20 | wejście wyłamanymi deskami z kuchni; pusty tron „dla Kane'a” z karteczką, świece, zdjęcia fanów, mały krąg, zapasowy „Kamień”, skrzynia z funduszem; ciało ostatniego strażnika tronu |
| Archiwum i biblioteka | x 9,5…20, z −20…−10 | regały wzdłuż alejki do wyjścia, katalog kartkowy, pulpit, drabina, portret założyciela |
| Pokój Twina | x 9,5…20, z −10…0 | wszystko podwójne i symetryczne względem linii na podłodze: łóżka, fotele, stoliki z kubkami, lampy, portrety, walizki, lustro |
| Sypialnia | x 10,5…20, z 0…10 | materace, piętrowe łóżka, kufry, suszarka, wieszak z szatami |
| Rupieciarnia | x 10,5…20, z 10…20 | stos desek, deski oparte o ścianę, warsztat, farby, rusztowanie, niedokończona tablica NIE WCHODZIĆ na kozłach, neon WARSZTAT |

## Easter eggi
Manifest (`ech_manifesto`), plan przejęcia świata z budżetem (`ech_world_plan`), przekreślona ISKRA, cel Kurogane, plakat werbunkowy, grafik dyżurów, karteczka o Kanem (skrytki w bramie i tron w ukrytej komorze), whiteboard z krokiem 3 „???”, NIE WCHODZIĆ — ECHO SŁUCHA (brama, korytarz, rupieciarnia), lustrzany pokój Twina, stos nieodebranych listów do Kane'a, ukryta komora, neon KARAOKE w foyer.

## Testy i zrzuty
`tests/unit/run27Navigation.test.ts`: osiągalność spawnów, wyjścia, kryjówek, każdego pomieszczenia i sceny, dwa ciała `echoCorpse`, pusty audyt geometrii. Zrzuty: `node tools/screens/run27Shots.mjs [katalog] [filtr]` (39 ujęć, co najmniej dwa na pomieszczenie).

## Runda 2 (detal ścian i sufitów)
- Pokoje „zadbane” (foyer, Twin, sypialnia, archiwum, planowanie, kuchnia, sanktuarium): boazeria `ech_boards` do 1,1 m, listwa, cokół, tapeta `ech_wallpaper` z odpadniętymi płatami (prześwituje `ech_plaster_soot`), gzyms, drewniane opaski drzwi (`lining()`).
- Ruina (brama, korytarze, nasłuch, ukryta komora, rupieciarnia): łaty desek przybite do ścian (`wallPatches()`); w korytarzach rytm zabitych okien co ok. 4 m po stronie zewnętrznej i rytm skrzyń, kabli i świeczek przy ścianie wewnętrznej (wolny pas przy zewnętrznej).
- Sufity: belki (w ruinie z desek), zacieki, odpadnięty tynk z deskowaniem; w sanktuarium pilastry, trzy sztankiety z reflektorami, zacieki.
- Brama: koksownik z płomieniem (ogień i bursztynowe światło), palety, przewrócony wózek.
- Pokój Twina: pary szaf, stolików z identycznymi kubkami, krzeseł, łóżek, plakatów i zegarów; lustro na osi; jeden dywan.
- Sypialnia: sznur z praniem, świeczki na skrzyniach, plecak, słuchawki, puszki, kosz, zdjęcia nad materacami.
- Sanktuarium: krąg `ech_sigil` odsłonięty (pufy i świeczniki poza znakiem, front otwarty na łuk), mocniejsze fioletowe światło; Kamień to nieregularne bloki ciemnej skały na cokole, z fioletowymi żyłami (`neon_violet`), kręgiem świeczek i ofiarami (garnek, kubek, kartki, taca, zdjęcie, popiół).

## Ocena i słabe miejsca
Ocena własna po rundzie 2: 8,5/10. Słabsze: łaty desek w korytarzach z bliska wyglądają kanciasto (czarny kontur na prymitywach); dużo bloków (≈1280) — `drawBudget` w `map:qa` tylko jako info, porównywalnie z run26.

## Przebudowa, grudzień 2026

- Błąd wyglądu: „odpadnięta tapeta” była gładkim prostokątem i wyglądała jak pusta tablica; teraz postrzępione ubytki z tynkiem i listwami (`run27_peel_*`, proceduralne).
- Dzwon Echa nad sceną (własny model), gobeliny Kręgu na bokach sanktuarium.
- Mechanizmy: zrzut dzwonu (dwie dźwignie na portalu), Kamień rażący cały krąg, światła sali, fundusz sekty w ukrytej komorze.
- Ocena: bezsensy 1,8; detal 1,8; nastrój 1,9; czytelność 1,6; charakter 1,9.
- Do poprawy: 12 punktów bez trasy wroga (za kasą foyer, między fotelami); archiwum i korytarze są ciemne.

Druga dogrywka (23 grudnia 2026): Adamaszek, okopcony tynk, boazeria i parkiet pokazują pełną teksturę. Mocniejsze
lampy w korytarzach i foyer, gobeliny Kręgu.
