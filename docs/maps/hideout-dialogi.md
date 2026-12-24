# Dialogi kryjówki: zasady i karty postaci

Dotyczy `src/data/hub/npcs.pl.json` (`lines`, `reactions`, rozmowy bez warunku kampanii), `events.pl.json`
i `props.pl.json`. Rozmowy `druzyna_m*` trzymają poziom i zostają; zmieniamy je tylko tam, gdzie mówią o miejscu,
którego już nie ma.

## Zasady

1. Postać mówi o swojej sprawie, a nie do gracza o grze. Podpowiedzi o sterowaniu, nagrodach i slotach należą do UI.
2. Jedna kwestia to jedna konkretna rzecz: przedmiot, liczba, imię, dług, zapach. Do ok. 120 znaków.
3. Bez aforyzmów, bez „w tym mieście nawet…”, bez wyjaśniania, czym jest Iskra albo Koalicja.
4. Bez schematu „nie X, tylko Y”, bez trójek i bez puenty w każdej kwestii. Część zdań urywa się albo dotyczy drobiazgu.
5. Humor bierze się z charakteru. Nikt nie wie, że jest zabawny.
6. Kwestie jednej postaci składają się w małą historię (dług Kuby, śrubka Miry), która rusza po misjach.
7. Po śmierci i po zwycięstwie każdy reaguje po swojemu; nikt nie wygłasza pochwały.
8. Test: po zasłonięciu imienia wiadomo, kto mówi.

## Karty i próbki

| Postać        | Jak mówi                                  | Sprawa                                              | Próbka                                                                                          |
| ------------- | ----------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Mira          | krótko, rozkazami, w trakcie roboty       | szuka brata; w warsztacie wiecznie czegoś brakuje   | „Stój. Gdzieś przy twoim bucie leży śrubka, której szukam od wtorku.”                           |
| Seweryn       | cicho, słuchem i muzyką, z suchym żartem  | dawny współzałożyciel Kręgu; dla stacji stroiciel   | „Twoje ręce brzęczą. Cicho, gdzieś koło A.”                                                     |
| Doktor Wolan  | spokojnie, w liczbach, bez pocieszania    | prowadzi zeszyt, którego nikomu nie pokazuje        | „Wstrzymujesz oddech, kiedy mówisz, że nic nie boli. Jedenaście sekund. Poprzednio było osiem.” |
| Kapitan Szron | meldunkami, żart podany jak rozkaz        | tablica z haczykami; nie umie odpoczywać            | „Trzy wyjścia z sektora. Dwa są na mapie.”                                                      |
| Bajt          | szybko, urywa, chwali się i zaraz żałuje  | nie śpi, bo ktoś odpisuje mu z sieci Orbisu         | „Orbis przysłał mi ankietę po włamaniu. Dałem cztery gwiazdki. Za wolno odpowiadali.”           |
| Stary Tomasz  | powoli, zaczyna od środka historii        | beczka i ludzie, którzy przy niej siedzieli         | „Tę beczkę toczyłem z Hut całą noc. Pod koniec sprawdziłem. Była pełna.”                        |
| Hela          | zrzędzi, a i tak nakłada                  | czwarty tydzień rzepy przez dług Kuby               | „Rzepa. Nie patrz tak, Kuba komuś pożyczył i oddają nam w rzepie.”                              |
| Kuba          | tłumaczy się, zanim ktoś zapyta           | ten sam dług z drugiej strony                       | „To nie był hazard. Obstawialiśmy, o której przyjdzie Hela.”                                    |
| Teo           | godzinami i numerami składów              | dwuminutowe spóźnienie sprzed lat                   | „Szósta zero dwie. Powinna być szósta. Do dziś wiem, kto przytrzymał drzwi.”                    |
| Iga           | do kabli czulej niż do ludzi              | wojna z Mirą o przekaźniki                          | „Ten kabel jest pod prądem. Tamten chyba też. Idź środkiem.”                                    |
| Ola i Staś    | wierzą we własne zasady                   | kontroler, który mieszka w wodzie                   | „Staś mówi, że w wodzie siedzi kontroler. Skaczę po suchym, bo nie mam biletu.”                 |
| Jarek         | plotkuje, poprawia się w pół zdania       | trzyma Ewie miejsce i udaje, że to przypadek        | „Na kanale jest niedźwiedź. Dobra, wymyśliłem. W czwartek wrócił do mnie z opisem futra.”       |
| Ewa           | terenem: brzeg, wiatr, grunt              | wie o krześle Jarka od września                     | „Zachodni brzeg. Glina. But zostanie, noga wyjdzie.”                                            |
| Rudy          | dyskretnie, więc wszyscy wszystko wiedzą  | nalewa kieliszek dla Piotra                         | „Nic nie słyszałem, stoję za barem.”                                                            |
| Nina          | kpi z ceł i granic                        | z tego peronu uciekała z mamą w kaloszach w kaczki  | „Do oclenia mam katar i jeden bardzo ciężki płaszcz.”                                           |
| Lena          | do mikrofonu, szeptem, źle liczy czas     | boi się ciszy na antenie; walc pana Henryka         | „Na górze słucha mnie czterdzieści osób. Albo jedna na czterdziestu radiach.”                   |
| Zofia         | poleceniami, bez współczucia w głosie     | listy tych, którzy nie odebrali rzeczy              | „Pokaż rękę. Drugą. Tę, którą chowasz.”                                                         |
| Marek         | każde zdanie kończy ceną                  | zegarek Teo, którego nie umie sprzedać              | „Ten zegarek nie jest na sprzedaż. Znaczy jest. Za dziewięćset.”                                |
| Grzesiek      | szeptem, bo Zenek słyszy                  | ktoś puka zza bramy (to Bruno)                      | „Co noc trzy stuknięcia. Odstukuję cztery.”                                                     |
| Witek         | do worka i do siebie                      | kolano, o którym wie tylko Zofia                    | „Kolano nie boli. Zofia ci powie, że boli.”                                                     |
| Paweł         | meldunkiem o rzeczach nieważnych          | buty płynące kanałem                                | „Stan wody: bez zmian. But: jeden, lewy.”                                                       |
| Bogna         | tym, co znalazła w kieszeniach            | zaszyte zdjęcie Szrona                              | „Trzy bezpieczniki, łyżka i druga łyżka. Hela mnie ozłoci.”                                     |
| Feliks        | pojedynczymi słowami, patrzy na buty      | buty w rozmiarze 41 bez właściciela                 | „Ewa: obcas. Kuba: całość. Ty: lewa pięta.”                                                     |
| Kaja          | czasem spalania                           | drzwi, ławki i podkłady, których nie wolno spalić   | „Dąb: godzina. Drzwi od szafy: trzydzieści siedem minut.”                                       |
| Bruno         | za głośno i z zachwytem                   | nocna drezyna, czyli „pociąg-widmo” Wiesi           | „Rozjazd siedemnaście! Kocham go.”                                                              |
| Irena         | komunikatami peronowymi, potem przeprasza | przytrzymała drzwi kobiecie z dzieckiem (mama Niny) | „Mam w aktach dwie minuty opóźnienia.”                                                          |
| Olek          | w biegu, w minutach                       | miska Heli na trzecim piętrze                       | „Nie mogę gadać, mam cztery minuty. Dobra, trzy.”                                               |
| Łucja         | do każdego „dziecko”                      | smar na rękawie Bruna, siedemnaście lewych skarpet  | „Pięciu synów opierałam, ja znam smar.”                                                         |
| Tadek         | reklamą ostatniej sztuki                  | ten sam kasownik sprzedany dwa razy                 | „Korbka też ostatnia sztuka, więc ostrożnie.”                                                   |
| Wiesia        | godzinami co do minuty                    | notes o wszystkich, nikt jej nie pyta               | „Kapitan: trzecia dziesięć, trzecia czterdzieści. Myśli, że chodzi cicho.”                      |

## Kto co wie o Rezonansie

- Rezonanci to dla mieszkańców plotka. O Kręgu Echa słyszeli bajkę do straszenia dzieci i tak o nim mówią. Nazwy „Krąg Echa” używa tylko Seweryn.
- Iskra nie zna przeszłości Seweryna. Szron widzi, że wilgoć nie tłumaczy wiszących kropli, i nie pyta.
- Seweryn odsłania historię rozdziałami (`mentor.pl.json`): dopiero od poziomu 12 pada nazwa Kręgu, od 16 imię Kane’a.

## Jak mieszkańcy mówią o graczu

- Sześć progów poważania. Każdy reaguje przez własną sprawę, a nie pochwałą: Hela dolewa, Marek obniża cenę, Szron przesuwa haczyk.
- Kwestia do gracza nie używa form z rodzajem („zrobiłeś”, „byłaś”). Zamiast nich czas teraźniejszy, bezokolicznik albo rzeczownik.

## Jak sprawy się łączą

Kwestie bazowe, rozmowy i `campaignLines` opowiadają te same zdarzenia z różnych stron. Gracz składa je sam:

- **Pukanie**: Bruno wraca nocą drezyną i puka, Grzesiek odpukuje „Zenkowi”, Wiesia zapisuje pociąg bez świateł.
- **Dwie minuty**: Irena przytrzymała drzwi, Teo do dziś liczy spóźnienie, a dzieckiem w kaloszach była Nina.
- **Rzepa**: Kuba przegrał, Hela gotuje; po M3 rzepę zastępuje kasza.
- **Przekaźniki**: Mira i Iga oskarżają siebie nawzajem, biorą je Ola i Staś na „bilety”; sprawa kończy się po M6.
- **Buty**: Feliks szuka pary, Paweł widzi je w kanale, Tymon chodzi w brązowych do M18.

## Drobne sprawy

Teksty w `src/data/hub/favors.pl.json`; zasady kwestii te same co wyżej. Każda sprawa mówi o dwojgu ludzi, którzy nie umieją czegoś
powiedzieć wprost, a gracz tylko nosi przedmiot. Notatka to jedno zdanie bez ozdób. Zakończenie nie dziękuje, tylko pokazuje skutek.
Kwestie po sprawie: `campaignLines` z `after: sprawa-<id>`.

## Dane

- `campaignLines` w `npcs.pl.json` przyjmuje `after` (od tej misji) i `until` (do tej misji); wymagane jest co najmniej jedno.
- Rozmowa rusza, gdy uczestnicy są bliżej niż `tuning.hub.chatterSpreadM`; chodzący przystają do jej końca.
- Kwestie i rozmowy PL mają odpowiednik EN w `src/data/i18n/en/hub/`; pokrycie sprawdza `npm run i18n:coverage -- --lang en`.
