# Plan agenta C: boss5, boss6, run2, run17–run22, run26, run27 i elementy interaktywne

Zasady i rubryka: [qa.md](qa.md); plan wspólny: [ulepszanie-map-plan.md](ulepszanie-map-plan.md). Baza elementów
interaktywnych: [../systems/mechanisms.md](../systems/mechanisms.md) (scena `?scene=room-test&room=mechanismYard&debug=1`).

Kolumna „wrogowie”: punkty dostępne dla gracza bez trasy wroga (przed → po poprawce nawigacji agenta A).
Oceny „przed” po obejrzeniu wszystkich arkuszy obchodu (cztery kierunki z 6–16 punktów).

| Mapa  | Uwagi z obchodu                                                                                         | Wrogowie  | Przed | Po  | Elementy interaktywne                                                             | Stan                                             |
| ----- | ------------------------------------------------------------------------------------------------------- | --------- | ----- | --- | --------------------------------------------------------------------------------- | ------------------------------------------------ |
| run2  | piętra jednakowo granatowe, gołe ściany tylnych korytarzy, puste podesty, strzałka podłogowa do wejścia | 531 → 104 | 6,5   | 8,5 | rzeźba Nova (zrzut, dwie dźwignie), wyłącznik światła, otwierany sklep z zapasami | etap 2 gotowy (e95aa798 + poprawki po obchodzie) |
| run18 | spójne koszary, ale monotonna oliwka i beton, zero neonów, puste narożniki, płaska siłownia             | 143 → 50  | 7,0   |     |                                                                                   | do zrobienia                                     |
| run20 | duże puste pokoje, powtarzalne ściany, dwa pokoje na piętrach bez tras wrogów                           | 442 → 123 | 7,0   |     |                                                                                   | do zrobienia                                     |
| run17 | świetny rdzeń i oko na podłodze; puste ściany w galerii dolnej, wąskie szczeliny za schodami            | 252 → 27  | 7,5   |     |                                                                                   | do zrobienia                                     |
| run21 | mieszkania dobre; końce korytarza gołe, mało neonu                                                      | 1 → 1     | 7,5   |     |                                                                                   | do zrobienia                                     |
| run22 | hala dobra; tło szare, powtarzalny pas ostrzegawczy, suwnica tylko jako dekoracja                       | 17 → 9    | 7,8   |     |                                                                                   | do zrobienia                                     |
| run26 | centrum dowodzenia mocne; ostre białe plamy odbić na ścianach, puste ściany działowe                    | 181 → 13  | 7,8   |     |                                                                                   | do zrobienia                                     |
| run19 | kopuła i drzewo znakomite; ciemne płyty w śluzach                                                       | 119 → 37  | 8,3   |     |                                                                                   | do zrobienia                                     |
| run27 | gęsta i klimatyczna; pojedyncze puste ściany                                                            | 83 → 12   | 8,5   |     |                                                                                   | do zrobienia                                     |
| boss5 | szczyt we mgle piękny; pudło drzwi na zboczu                                                            | –         | 8,0   |     | –                                                                                 | do zrobienia                                     |
| boss6 | jaskinia dobra; środek areny ciemny, plamy przepaleń na ścianach                                        | –         | 8,0   |     |                                                                                   | do zrobienia                                     |

## Stan bazy elementów interaktywnych

Na `main` od e95aa798 (kod: b6649656, 65c032c4). Testy: `tests/unit/mechanisms.test.ts` (14), e2e roomScene, hazards,
mainMenu i hub 26/26 przed scaleniem. W przeglądarce sprawdzone na poligonie: zrzut ładunku, para, wyłącznik światła,
roleta, platforma z graczem, wybuch zbiornika; w run2: zrzut rzeźby, roleta z wejściem do sklepu i skrzynia zapasów.
Nieruszone: sterowanie mechanizmami przez wrogów (wrogowie ich nie używają).

## Etap 2: zmiany i oceny po

### run2: 6,5 → 8,5

- Każda kondygnacja ma własną posadzkę (kamień, terazzo, szachownica) i kolor listwy atrium (bursztyn, fiolet).
- Rzeźba „Nova” nad fontanną (model własny), trzy murale i plakaty na pustych ścianach, spocznikach i bokach schodów.
- Tapeta art deco zamiast granatowych kafli, strzałki podłogowe wskazują wyjście, ciemne tło za kratami atrap witryn.
- Ocena: bezsensy 1,8; detal 1,7; nastrój 1,8; czytelność 1,7; charakter 1,5 (razem 8,5).
- Do 9 brakuje: większej różnorodności fasad sklepów w długich pasażach i większej liczby motywów murali (dwa się powtarzają).
- Sonda gracza: 8 punktów bez trasy wroga (było 104 po poprawce nawigacji, 531 na początku).
