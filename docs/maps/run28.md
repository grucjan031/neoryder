# run28 — Kasyno na wodzie „Złoty Karp”

Parowiec-kasyno co noc cumuje przy innym nabrzeżu. Dług reguluje się o świcie, kiedy statek jest już na środku rzeki, a jedynym właścicielem na papierze jest karp (lat 41) z akwarium w gabinecie. Gracz wchodzi od zaułka przez nabrzeże i trap, wychodzi po drugiej stronie pontonem promu. Akcent mapy to wielka ruletka w środku sali i statek stojący na prawdziwej wodzie; ryba pojawia się tylko jako galion, mural i neon (złotą lampę-suma ma już run23).

Generator: `tools/arenas/run/run28.mjs`, bryła i wyposażenie `_run28Karp.mjs`, wspólny zestaw map run28–run30 `_placeKit.mjs`. Pogoda i motyw `riverCasino` (deszcz, wiatr, panorama miasta, hemi 3,7). Barwy: szmaragd, purpura i orzech z mosiądzem wewnątrz, kremowa stal na zewnątrz.

## Układ (X na wschód, Z na południe), trzy pokłady

| Miejsce                               | Rzut                                | Treść                                                                                                                 |
| ------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Nabrzeże                              | x −26…26, z 15…21, y 0              | start (x = −14), stojaki z afiszem i regulaminem, kolejka do trapu, budka, kontener, dwa trapy (x = 0 i x = 14)       |
| Pokłady otwarte                       | x −28…35, z −13…12, y 0             | promenady po obu stronach, rufa z obracającym się kołem łopatkowym, dziób z masztem ładunkowym, kabestanem i galionem |
| Sala gry                              | x −8…8, z −8,5…7,5, y 0, wys. 7,6 m | wielka ruletka (wirnik się kręci), scena z kołem fortuny i muralem, stoły, schody na galerię                          |
| Bar „Muł”                             | x −22…−8, z −1,5…7,5                | regały z butelkami, lada, kanapy, szafa grająca, okna na rufę                                                         |
| Kambuz                                | x −22…−8, z −8,5…−1,5               | kuchnia, stół rybny, zejście do siłowni                                                                               |
| Aleja automatów                       | x 8…16, z −1,5…7,5                  | automaty z wygiętym ekranem, zawsze „PRAWIE!”, zejście do kubryku                                                     |
| Kasa i liczarnia                      | x 8…16, z −8,5…−1,5                 | okno kasowe z kratą, sejfiki, tablica dłużników                                                                       |
| Galeria, Salon sumów, Gabinet, Mostek | y 4                                 | podkowa nad salą, stoły karciane, akwarium z właścicielem i akt własności, koło sterowe i ekrany kamer                |
| Górny obchód                          | y 4                                 | balkon rufowy i dziobowy połączone pomostem nad południową promenadą, dwa zewnętrzne biegi                            |
| Siłownia, Ładownia, Skarbiec, Kubryk  | y −3,6                              | maszyna parowa z kołem zamachowym i dwoma kotłami, wycofane automaty, skrytki, prycze i bilard                        |
| Ponton promu                          | x 5…19, z −21…−15,5                 | wyjście (x = 12)                                                                                                      |

Do każdego pokładu prowadzą co najmniej dwie drogi: galeria ma schody w sali i dwa biegi zewnętrzne, dół ma zejście w kambuzie i w alei automatów.

## Bliska przyszłość (24 grudnia 2026)

Kasyno jest stare, ale dom inwestuje tam, gdzie pilnuje pieniędzy. Układ, trasy, spawny, mechanizmy i paleta bez zmian; nowe rzeczy świecą materiałem, bez nowych świateł punktowych.

- **Wielka ruletka:** świetlny tor i numery na polach, ramię krupiera z kulką na obręczy, nad wirnikiem obracający się hologram wyniku.
- **Na zewnątrz:** karp-hologram (7,8 m) krąży wokół masztu z obrotowym radarem na dachu; linie światła na burcie i gzymsach, żaluzje z łusek w ciemnych oknach, obręcze światła i prądnice na kole łopatkowym, kamery na lampach pokładowych.
- **Trap:** bramka „SKAN DŁUGU” (przejście 2,5 m).
- **Obsługa:** krupierzy-automaty przy stole w sali, w Salonie sumów i po zmianie przy bilardzie w kubryku; barman-karafka na szynie nad ladą „Mułu” i holograficzna karta drinków; ramię z nożem nad stołem rybnym w kambuzie.
- **Automaty:** nowa generacja z wygiętym ekranem, czytnikiem dłoni i hologramem nagrody; stare maszyny z dźwignią stoją w ładowni jako wycofane.
- **Scena:** Lola Sum z afisza śpiewa jako hologram.
- **Kasa i skarbiec:** skaner siatkówki i dłoni w okienku, liczarka żetonów, tablica dłużników na żywo, wózek samojezdny ze skrzyniami i licznik „BRAKUJE: 1”.
- **Gabinet:** akwarium z aparaturą podtrzymania życia i parametrami właściciela.
- **Mostek:** autopilot obejmuje stare koło sterowe (kurs: środek rzeki o świcie, sternik: zbędny), stół z holomapą rzeki.
- **Siłownia:** rdzeń hybrydowy z wirującym uzwojeniem wbudowany w maszynę parową.

## Easter eggi

Akt własności statku wystawiony na karpia (gabinet, galeria) i sam karp w akwarium z czapką kapitana na pokrywie; ekrany „PRAWIE!”; tablica „Dłużnicy — kurs o świcie” z gumową kaczką; punkt 4 regulaminu „Karpia nie karmić”; skrytka z kopertą „Dla karpia, z napiwku”; hologram ruletki pokazuje 41 (wiek karpia), czyli numer, którego na kole nie ma; w skarbcu brakuje jednego żetonu.

## Mechanizmy

Dźwignia na dziobie zrzuca skrzynię żetonów z bomu; zawór w siłowni wypuszcza parę spod kotłów; przycisk w skarbcu odsuwa kratę skrytki (zapas). Do tego dwie beczki wybuchowe i zwarcie w ładowni.

## Modele i tekstury

57 modeli `run28_*` (`tools/blender/sets/run28_karp.py`): dziób, karp-galion, koło łopatkowe, komin, ruletka, stoły, automaty, koło fortuny, portal sceny, kasa, maszyna parowa, kocioł, moduły ścian i elewacji, żyrandol, akwarium, szalupa, trap, maszt. 14 tekstur Codexa (`tools/textures/mapyDPrompts.py`, eksport `mapyD.py run28`) i 7 proceduralnych ekranów i hologramów (`tools/textures/run28Futuro.py`). `run28_deck_lamp` stoi też na run30; wersja z kamerą to osobny `run28_lamp_cam`. Element `spinner` w `setPieces` obraca koło łopatkowe, ruletkę, koło fortuny, koło zamachowe, karpia w akwarium, radar, hologramy, uzwojenie rdzenia oraz ramiona i barmana (wahadłowo, `swingRad`).

## Weryfikacja (24 grudnia 2026)

- `map:qa`: 0 błędów, 0 ostrzeżeń (zostały wpisy `info`).
- Świadomy wyjątek `modelInPassage`: krupier w sali stoi przy polu ściany między pilastrami, nie w drzwiach.
- `playerProbe --advanced`: brak upadków, wyjść poza obrys i pułapek; brak azylów. 15 pojedynczych punktów bez trasy wroga (przy nadburciu dziobu, za szalupą).
- `collisionAudit`: brak przestrzałów przez modele poza szczeliną 10–14 cm przy regale `dc_back_bar` (6 promieni); największa różnica kształtu to kula w ładowni (0,55 m) i tablica neonu na dachu.
- Test `run28Navigation.test.ts`: spawny, wyjście, każde pomieszczenie na trzech pokładach, pusty audyt geometrii.
- Zrzuty: `node tools/screens/placeShots.mjs run28` (37 kadrów) przed i po zmianie, obejrzane; licznik FPS 60 we wszystkich kadrach (limit 60).

## Ocena

9,0/10: bezsensy 1,8; detal 1,9; nastrój 1,9; czytelność 1,5; charakter 1,9.

Znane słabe miejsca: kambuz i kubryk są prostsze od sal reprezentacyjnych; sufity kremowych pomieszczeń przepalają się tuż nad świetlówkami; dziób jest otwarty i strzelecki, osłon jest tam mniej niż w środku. Ładownia zmieniła się najmniej; neon `bar_24h` nad regałem baru jest zasłonięty koroną regału (tak było wcześniej). Kule przelatują przez ramię krupiera, ramię kuchenne i barmana, bo ruchome elementy `spinner` nie mają kształtu. Nie sprawdzono ręcznej rozgrywki z falami wrogów.
