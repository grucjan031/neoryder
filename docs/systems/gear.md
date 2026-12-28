# Ekwipunek gracza (EQ2)

Schowek mieści 120 sztuk, wliczając założone. Po jednej sztuce trafia do rdzenia, splotu, serwa i soczewki. Ekwipunek nie zmienia modelu gracza. Run i misja kopiują założone sztuki na starcie, także do zapisu. Wyzwania dnia i tygodnia oraz czasówki pomijają sprzęt.

## Nagrody

Po losowaniu legendy niezależny strumień gear może zastąpić jedną zwykłą kartę (bazowo 65%, rośnie z głębokością runu i o +10 pkt proc. za każdą pokonaną elitę; przy płytkiej śmierci po 1–2 pokojach spada do 65% bazy, a przy porażce bez ukończenia 1. pokoju karty nie pojawiają się w ogóle). Zastępuje najpierw kartę XP z zapasu, a dopiero bez niej inną zwykłą kartę, więc nie odbiera dochodu NOX i nie spowalnia warsztatu. Na najwyższym poziomie kart XP nie ma, więc przedmiot staje w pustym miejscu obok karty NOX. Po dwóch odebranych wyborach bez przedmiotu kolejny zawiera go na pewno. Wybranie przedmiotu zeruje licznik, także przy automatycznej rozbiórce. Po płytkiej śmierci (1–2 pokoje) wypadają poziomy I–II, po głębszej porażce I–III, a po zwycięstwie I–IV. Progi jakości (`rewardMult + 0,25 × elity`, w tym najwyższy próg `minMult: 2,55` z 12% na Poziom IV) i wagi zawiera `src/data/meta/runRewards.json`.

Odbiór przy pełnym schowku daje NOX według poziomu, odpowiednio 15, 40, 120, 350 lub 900. Karta pokazuje tę kwotę. Odbiór zajmuje oczekujący wybór tylko raz. Zapis v14 zachowuje starsze dane bez ekwipunku, odrzuca indywidualnie wadliwe sztuki i czyści błędne sloty.

## Łączenie i rozbiórka

Poziomy I–III wymagają pięciu sztuk, IV trzech. Mityczny przedmiot kończy ścieżkę. Wynik jest o poziom wyższy. Szansa konkretnej definicji to iloczyn udziału jej slotu i udziału jej zestawu w składnikach. Ziarno zależy od nextId. Blokada i założenie wykluczają zużycie. Automatyczny wybór bierze najniższą zaokrągloną sumę iloczynów wartości i wag statystyk (`weights`, ujemne dla odnowienia uniku i otrzymywanych obrażeń) bez premii zestawu i efektów sytuacyjnych.

Liczba różnych dodatków wynosi kolejno 0, 1, 2, 3 i 3. Wartość interpoluje między min a max (od słabszego do silniejszego efektu), po czym jest mnożona przez `affixScale` poziomu. Na V roll wynosi 1. Przy odczycie schowka, karty, runu i checkpointu pozostają pierwsze poprawne różne dodatki z aktualnej puli do limitu poziomu. Braki nie są losowane. Błąd dodatku nie usuwa przedmiotu. Wymagane są znane defId, poziom I–V i dla posiadanej sztuki poprawny unikalny uid. Błędna blokada przyjmuje false. Parametry schowka, rozbiórki, łączenia, dodatków i zestawów zawiera `src/data/meta/gear.json`.

## Balans

Dwie części dają stałą premię, cztery uruchamiają dodatkową synergię. Rdzeń działa niezależnie od kompletu od IV, na V silniejsza wersja zastępuje poprzednią. Czasy po ukośniku w kolumnie rdzenia odpowiadają poziomom IV i V. Ostatnia liczba w nawiasie to odnowienie.

| Zestaw         | 2 części                 | 4 części                                                                                       | Rdzeń IV / V                                                         |
| -------------- | ------------------------ | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Kieł Kurogane  | atak szybciej o 4%       | parowanie daje +25% obrażeń wręcz na 4 s (8 s)                                                 | egzekucja leczy 6 / 10 HP (4 s)                                      |
| Szlif Iskry    | +12% wytrzymałości       | zabójstwo wręcz daje +18% ruchu i +15% obrażeń wręcz na 3 s (5 s)                              | trafienie wręcz powoduje krwawienie przez 3 / 5 s (5 s)              |
| Echo Orbis     | +10% energii             | zabójstwo mocą zwraca 15 energii (3 s)                                                         | użycie mocy daje +12 / 18% obrażeń mocy na 4 s (6 s)                 |
| Puls Helixy    | +10% regeneracji energii | trafienie mocą przenosi 40% obrażeń na kolejny cel do 5 m (3 s)                                | zabójstwo mocą wywołuje wybuch przy celu, 3 m, 18 / 28 obrażeń (4 s) |
| Sokół Orbis    | +3% obrażeń              | co szóste trafienie w ciągu 6 s zadaje +60% obrażeń                                            | zabójstwo bronią palną usuwa 20 / 35 ciepła (3 s)                    |
| Salwa Kurogane | +10% chłodzenia          | przegrzanie usuwa całe ciepło i wywołuje wybuch wokół gracza, 4 m, 25 obrażeń, odrzut 4 (20 s) | zabójstwo bronią palną przyspiesza atak o 12 / 18% na 4 s (6 s)      |
| Węzeł Iskry    | +4% zdrowia              | po otrzymaniu obrażeń kolejne są mnożone przez 0,8 przez 3 s (10 s)                            | egzekucja daje 8 / 14 energii i 3 / 5 HP (4 s)                       |
| Widmo Helixy   | −8% odnowienia uniku     | unik daje +20% obrażeń na 3 s (6 s)                                                            | unik spowalnia wrogów do 3 m na 1,5 / 2,5 s (6 s)                    |

Atak to obrażenia × szybkość ataku. Obrona to zdrowie / mnożnik otrzymywanych obrażeń. Siła to ich iloczyn, z bazą 1. Tabela obejmuje stałe premie z dodatkami. Na V obie soczewki Mocy mają gwarantowany dodatek obrażeń. Pozostałe losowane dodatki nie wchodzą do wzoru.

| Zestaw | Atak I  | Obrona I | Siła I  | Atak V  | Obrona V | Siła V  |
| ------ | ------- | -------- | ------- | ------- | -------- | ------- |
| fang   | 1,06566 | 1,01250  | 1,07898 | 1,18770 | 1,07000  | 1,27084 |
| edge   | 1,02962 | 1,01492  | 1,04498 | 1,16640 | 1,07527  | 1,25419 |
| echo   | 1,01540 | 1,01540  | 1,03104 | 1,10800 | 1,08000  | 1,19664 |
| pulse  | 1,01610 | 1,01636  | 1,03273 | 1,11800 | 1,08696  | 1,21522 |
| scope  | 1,04800 | 1,01800  | 1,06686 | 1,12000 | 1,09000  | 1,22080 |
| salvo  | 1,03531 | 1,01781  | 1,05375 | 1,17720 | 1,09890  | 1,29363 |
| spark  | 1,01500 | 1,05500  | 1,07083 | 1,08000 | 1,11000  | 1,19880 |
| ghost  | 1,01890 | 1,01926  | 1,03853 | 1,10000 | 1,11111  | 1,22222 |

Chłodzenie dotyczy aktywnej broni z ciepłem. Halny i Grawiton nie przegrzewają się. Szybkość ataku wpływa na ostrze i odstęp między strzałami, pomija stały rytm wiązki i czas ładowania paralizatora. Odnowienie uniku jest pobierane na początku uniku.

## Sprawdzenie ręczne

W konsoli debug kryjówki użyj `gear give fang_core 4`, `gear fill 1 119`, `gear list` i `reward roll`. Na karcie sprzętu sprawdź komunikat o NOX, następnie odbierz ją i sprawdź saldo. `gear clear` opróżnia schowek bez cofania licznika. Panel stacji: `src/ui/hub/gearPanel.ts`.
