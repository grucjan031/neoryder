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
| Aleja automatów                       | x 8…16, z −1,5…7,5                  | trzy modele automatów, na ekranach zawsze „PRAWIE!”, zejście do kubryku                                               |
| Kasa i liczarnia                      | x 8…16, z −8,5…−1,5                 | okno kasowe z kratą, sejfiki, tablica dłużników                                                                       |
| Galeria, Salon sumów, Gabinet, Mostek | y 4                                 | podkowa nad salą, stoły karciane, akwarium z właścicielem i akt własności, koło sterowe i ekrany kamer                |
| Górny obchód                          | y 4                                 | balkon rufowy i dziobowy połączone pomostem nad południową promenadą, dwa zewnętrzne biegi                            |
| Siłownia, Ładownia, Skarbiec, Kubryk  | y −3,6                              | maszyna parowa z kołem zamachowym i dwoma kotłami, wycofane automaty, skrytki, prycze i bilard                        |
| Ponton promu                          | x 5…19, z −21…−15,5                 | wyjście (x = 12)                                                                                                      |

Do każdego pokładu prowadzą co najmniej dwie drogi: galeria ma schody w sali i dwa biegi zewnętrzne, dół ma zejście w kambuzie i w alei automatów.

## Easter eggi

Akt własności statku wystawiony na karpia (gabinet, galeria) i sam karp w akwarium z czapką kapitana na pokrywie; ekrany „PRAWIE!”; tablica „Dłużnicy — kurs o świcie” z gumową kaczką; punkt 4 regulaminu „Karpia nie karmić”; skrytka z kopertą „Dla karpia, z napiwku”.

## Mechanizmy

Dźwignia na dziobie zrzuca skrzynię żetonów z bomu; zawór w siłowni wypuszcza parę spod kotłów; przycisk w skarbcu odsuwa kratę skrytki (zapas). Do tego dwie beczki wybuchowe i zwarcie w ładowni.

## Modele i tekstury

39 modeli `run28_*` (`tools/blender/sets/run28_karp.py`): dziób, karp-galion, koło łopatkowe, komin, ruletka, stoły, automaty, koło fortuny, portal sceny, kasa, maszyna parowa, kocioł, moduły ścian i elewacji, żyrandol, akwarium, szalupa, trap, maszt. 14 tekstur Codexa (`tools/textures/mapyDPrompts.py`, eksport `mapyD.py run28`). Element `spinner` w `setPieces` obraca koło łopatkowe, ruletkę, koło fortuny, koło zamachowe i karpia w akwarium.

## Weryfikacja (24 grudnia 2026)

- `map:qa`: 0 błędów, 0 ostrzeżeń (zostały wpisy `info`).
- `playerProbe --advanced`: brak upadków, wyjść poza obrys i pułapek; brak azylów. 16 pojedynczych punktów bez trasy wroga (przy nadburciu dziobu, za szalupą).
- `collisionAudit`: brak przestrzałów przez modele poza szczeliną 10–14 cm przy regale `dc_back_bar` (4 promienie); największa różnica kształtu to kula w ładowni (0,5 m) i tablica neonu na dachu.
- Test `run28Navigation.test.ts`: spawny, wyjście, każde pomieszczenie na trzech pokładach, pusty audyt geometrii.
- Zrzuty: `node tools/screens/placeShots.mjs run28` (37 kadrów), obejrzane.

## Ocena

8,8/10: bezsensy 1,8; detal 1,8; nastrój 1,9; czytelność 1,5; charakter 1,8.

Znane słabe miejsca: kambuz i kubryk są prostsze od sal reprezentacyjnych; sufity kremowych pomieszczeń przepalają się tuż nad świetlówkami; dziób jest otwarty i strzelecki, osłon jest tam mniej niż w środku. Nie sprawdzono ręcznej rozgrywki z falami wrogów.
