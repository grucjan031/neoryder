# Implanty runu

Po walce wybierasz jedną z trzech kart. Impuls (zieleń), Splot (fiolet) i Osobliwość (bursztyn) odpowiadają kluczom common, rare i epic. Każdy poziom zawiera dziesięć różnych mechanik. W sklepie płacisz odpowiednio 40, 75 lub 120 Kredytów. Przy odpoczynku możesz zamienić kartę na wskazaną ewolucję o poziom wyżej zamiast leczenia. Tracisz działanie poprzedniej karty. Posiadany cel blokuje wymianę.

| Poziom | Implant | Ścieżki | Działanie | Ewolucja |
| --- | --- | --- | --- | --- |
| Impuls | Serwościęgna (`servoTendons`) | Ostrze | Po doskoku pierwsze cięcie ogłusza na 1 s. | Żarowa krawędź |
| Impuls | Splot podskórny (`subdermalWeave`) | Ostrze | Egzekucja przywraca 8 PZ, a splot zwiększa limit zdrowia o 20. | Pancerz Orbis |
| Impuls | Kondensator kory (`cortexCapacitor`) | Rezonans | Zabójstwo mocą zwraca 10 energii. | Pętla Rezonansu |
| Impuls | Zimny wyrzut (`cryoVents`) | Strzelec | Przegrzanie spowalnia wrogów w promieniu 5 m na 3 s. | Kocioł reaktora |
| Impuls | Zapłon (`corePrimer`) | Strzelec | Pierwszy strzał po doskoku podpala cel na 3 s. | Pęknięcie |
| Impuls | Synapsa burzowa (`stormSynapse`) | Rezonans | Po użyciu mocy doskok w ciągu 4 s razi pobliskich wrogów za 18 obrażeń. | Faza |
| Impuls | Zwierciadło (`mirrorCoil`) | Ostrze, Strzelec | Odbicie pocisku chłodzi broń o 12 i zwraca 5 energii. | Przetaktowanie |
| Impuls | Taran (`recoilCapacitor`) | Ostrze | Doskok odrzuca pobliskich wrogów i zadaje 6 obrażeń. | Nanokrwiobieg |
| Impuls | Detonator Helixy (`helixDetonator`) | Strzelec | Twoje wybuchy spowalniają trafionych wrogów na 2 s. | Metronom Chóru |
| Impuls | Łącze drużyny (`squadLink`) | Rezonans, Strzelec | Sojusznicy zadają o 15% więcej obrażeń i zwracają ci 4 energii za zabójstwo. | Iskrownik |
| Splot | Żarowa krawędź (`emberEdge`) | Ostrze | Cięcie podpala cel na 2 s. | Nawałnica |
| Splot | Nanokrwiobieg (`nanoBloodstream`) | Ostrze | Zabójstwo ostrzem przywraca 6 PZ. | Drugie serce |
| Splot | Przetaktowanie (`overclock`) | Ostrze, Rezonans | Parowanie zwraca 8 energii i podwaja częstotliwość doskoków na 3 s. | Iskra parowania |
| Splot | Pancerz Orbis (`orbisArmor`) | Ostrze, Strzelec | Po trafieniu przez 1,5 s otrzymujesz o 30% mniej obrażeń. | Pancerz reaktywny |
| Splot | Kocioł reaktora (`reactorBoiler`) | Strzelec, Ostrze, Rezonans | Po przegrzaniu przez 3 s ostrze i moce zadają o 25% więcej obrażeń. | Krzyżowy ogień |
| Splot | Metronom Chóru (`choirMetronome`) | Strzelec | Co czwarte trafienie w ciągu 3 s zadaje o połowę więcej obrażeń. | Szklany rdzeń |
| Splot | Pętla Rezonansu (`resonanceLoop`) | Rezonans | Użycie mocy leczy 4 PZ i wzmacnia obrażenia o 12% na 3 s. | Zmrok |
| Splot | Iskrownik (`sparkCoil`) | Rezonans, Strzelec | Łukomiot i Błyskawica rażą jeden dodatkowy cel. | Linia ognia |
| Splot | Faza (`phaseShell`) | Rezonans | Użycie mocy unieruchamia pobliskich wrogów ogłuszeniem na 1 s. | Wstrząs wtórny |
| Splot | Pęknięcie (`fracture`) | Strzelec | Trafienie z broni palnej nakłada kruchość na 3 s, zwiększając dalsze obrażenia o 20%. | Bezpiecznik termiczny |
| Osobliwość | Iskra parowania (`parrySpark`) | Ostrze | Parowanie przeciąża pobliskich wrogów na 3 s i zwraca 6 energii. | — |
| Osobliwość | Pancerz reaktywny (`reactiveArmor`) | Ostrze | Trafienie w ciebie wywołuje wybuch odrzucający wrogów i zadający 18 obrażeń. | — |
| Osobliwość | Bezpiecznik termiczny (`thermalFuse`) | Strzelec | Zabici strzałem wybuchają za 16 obrażeń i podpalają sąsiadów na 2 s. | — |
| Osobliwość | Szklany rdzeń (`glassCore`) | Strzelec, Rezonans | Tracisz 20% limitu zdrowia, ale strzały przenoszą 70% obrażeń na drugi cel. | — |
| Osobliwość | Drugie serce (`overdriveHeart`) | Ostrze, Rezonans | Egzekucja w pełni chłodzi broń i zwraca 30 energii. | — |
| Osobliwość | Zmrok (`nightfall`) | Rezonans | Zabójstwo mocą ogłusza wrogów w promieniu 4 m na 2 s. | — |
| Osobliwość | Krzyżowy ogień (`crossfire`) | Rezonans, Strzelec | Po użyciu mocy pierwszy strzał detonuje ładunek za 24 obrażenia. | — |
| Osobliwość | Nawałnica (`bladeStorm`) | Ostrze | Cięcie przenosi połowę obrażeń na drugiego wroga w promieniu 6 m. | — |
| Osobliwość | Wstrząs wtórny (`aftershock`) | Rezonans | Trafienie mocą wywołuje wybuch za 20 obrażeń, który rozrzuca wrogów. | — |
| Osobliwość | Linia ognia (`firingLine`) | Strzelec, Ostrze | Zabójstwo ostrzem ładuje pierwszy strzał falą ogłuszającą na 2 s. | — |

## Działanie

Definicje w `src/data/implants/*.json` przechodzą przez `implantSchema` i `loadImplantDefinitions`. Nazwa i opis mają odpowiedniki w `src/data/i18n/en/implants`, grafika w `public/assets/implants/<id>.webp`. Tagi sumują się do progów synergii. Modyfikatory mają źródło `implant:<id>`, wzrost limitu zdrowia dodaje różnicę PZ żywemu graczowi. `ImplantSystem` pilnuje unikalności i relacji ewolucji.

`SynergySystem` wykonuje wyzwalacze. Warunek `armedBy` przechowuje jeden ładunek na wyzwalacz. Ponowne przygotowanie odświeża okno, trafienie niewłaściwą bronią go nie zużywa. Ładunek nie przechodzi między pokojami. Efekty obszarowe mają odnowienie w danych. Obrażenia z tagiem `#synergy` nie tworzą pętli. HUD podaje nazwę przy aktywacji.

`DamageSystem` stosuje mnożnik obrażeń wychodzących z `Stats` z wyjątkiem `#hazard`, `#status` i `#derived`. Przeskok łańcucha otrzymuje `#derived`, bo bazuje na już zadanych obrażeniach. Wybuch o stałej sile z danych podlega skalowaniu. Odnowienie wyzwalacza zaczyna się, gdy zadziała przynajmniej jeden efekt. Karta pokazuje czas w sekundach.

Dwie kostki na run, po jednej dodatkowej za każdy poziom talentu. Wymiana dotyczy jednego miejsca, wyklucza posiadane i wszystkie dotąd pokazane karty tego wyboru. Pusta pula nie zużywa kostki. Nie można wymieniać w sklepie.

Podczas odpoczynku karta zestawia tracony efekt z nowym. Tagi, czas odnowienia i podgląd nowych synergii dotyczą implantu po zamianie. Wyliczenie progów pomija tagi usuwanego implantu.

## Balans

`implantBalance.test.ts` porównuje każdą kartę z tym samym zestawem bez implantów. Ostrze i Łukomiot mierzymy na pięciu egzekutorach w grupie, Błyskawicę i Rezonans na 3, 5 i 8 kolejnych celach. Zwrot 10 energii za zabójstwo pozwala od razu użyć jednej z tych mocy. Przy 15 energii gracz omijał przerwę na regenerację w krótkiej walce i ponad dwukrotnie zwiększał DPS. Pomiar nie obejmuje korzyści obronnych ani wszystkich kombinacji kart.

## Kontrola ręczna

W `?scene=room-test&debug=1` wpisz `implant <id>` z tabeli, np. `implant servoTendons`, wykonaj doskok i dwa cięcia. Tylko pierwsze ogłuszy. W `?scene=run&debug=1&seed=B3` wybierz walkę, użyj `run clear` i przejdź dalej. Sprawdź zmianę jednej karty, licznik, opis ewolucji w odpoczynku i koszt w sklepie.
