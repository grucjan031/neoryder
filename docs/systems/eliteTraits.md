# Cechy elit

## Dane i przydział

Każdy plik `src/data/eliteTraits/<id>.json` zawiera nazwę, opis, znak, wagę, minimalną warstwę, mnożniki kosztu i zdrowia oraz efekt. Opcjonalne `exclude` wyklucza rodzaje wrogów (`kind`), a `modifiers` zawiera modyfikatory Stats. Teksty angielskie mają tę samą ścieżkę pod `src/data/i18n/en/`.

Ustawienia `eliteTraits` w sektorze włączają cechy. Na mapie opis i znak dotyczą gwarantowanego wroga ostatniej fali elity (Egzekutor w Kurogane, ochroniarz Helixy na Bulwarze). Od warstwy 6 przy zagrożeniu co najmniej 4 ma dwie różne cechy. Od warstwy 3 zwykła walka ma 25% szansy na czempiona w drugiej lub trzeciej fali. Mapa nie zdradza czempiona. Misje, czasówki i areny nie korzystają z tego przydziału.

| Cecha | Reakcja w walce |
| --- | --- |
| Niestabilny | Po zabiciu, również egzekucją, wyjdź poza 3,2 m w 0,9 s. Wybuch zadaje 24 graczowi i 40 wrogom. |
| Samonaprawa | Przerywaj leczenie trafieniami. Po 3 s bez obrażeń odzyskuje 3% maksymalnego zdrowia na sekundę do 70%. |
| Osłona fazowa | Rozbij osłonę 35% HP, by ogłuszyć na 0,8 s. Odnawia się po 8 s bez trafień. |
| Przetaktowany | Ruch jest szybszy o 22%, odnowienie ataku krótsze o 18%. Zapowiedź trwa tyle samo. |
| Pijawka | Blokuj lub odbijaj. Trafienie odbiera 14 energii i leczy wroga o 6% jego maksymalnego zdrowia. |
| Sygnał alarmowy | Przy połowie zdrowia wzywa dwóch szturmowców raz na walkę. Zabij lub ogłusz w ciągu 1,2 s. |
| Dowódca | W promieniu 9 m sojusznicy otrzymują 25% mniej obrażeń. Linie pokazują chronionych. |

Premia za zabicie przez gracza lub sojusznika wynosi 12 kredytów za cechę. Posiłki alarmu zajmują miejsca w fali i nie dają kredytów. Zakończenie pokoju czeka na ostatni wybuch. Trafienie gracza tym wybuchem ma znacznik `#eliteBlast`, dzięki któremu raport śmierci pisze „Wybuch elity”, a nie „Zagrożenie otoczenia”.

Zapis v14 zachowuje dotychczasową strukturę. Po wznowieniu gry lista pokazanych komunikatów wynika z planu odwiedzonych węzłów i seeda. Ręczne spawny z konsoli nie należą do historii mapy.

## Próba w 30 sekund

1. Otwórz `?scene=trait-test&trait=commander&debug=1`. Sprawdź podwójny romb, podpis, obrys i linie do szturmowców.
2. Wpisz `trait volatile`, a potem `kill all`. Obserwuj zapowiedź na ziemi. `trait warded` rozpoczyna nową próbę z osłoną.
3. W `?scene=room-test&debug=1` użyj `spawn executor --trait leech,warded`. Stan odczytasz przez `window.__neoryder.query('traits')`.
4. W `?scene=run&debug=1&trait=beacon` porównaj podpowiedź elity z etykietą w walce. Przy ograniczonym ruchu lub wyłączonych błyskach obrys nie pulsuje.
