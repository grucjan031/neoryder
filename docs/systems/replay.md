# Odtworzenie próby

W trybie debug otwórz menu pauzy lub konsolę. Automatyczny zapis obejmuje początek próby. Polecenie `replay record` zachowuje ten początek, a przy wyłączonej historii uruchamia nową próbę. `replay stop` zamyka nagranie. `replay export` pobiera plik, a `replay export 1`, `2` lub `3` wybiera wpis historii od najnowszego. `replay load` otwiera plik. `replay play 4` odtwarza go od początku z poczwórną prędkością. Podczas odtwarzania `replay speed 1|2|4` zmienia prędkość, a Esc otwiera pauzę. Nazwę zapisu dla `?replay=` podaje `query('replay').name`.

## Plik i granica symulacji

Plik UTF-8 `.neoreplay.json` ma wersję 1. Nagłówek przechowuje build, seed, scenę, parametry startu, tryb, poziom trudności, ustawienia oraz stany startowe z serializatorów meta, runu i punktu kontrolnego. Gra odtwarza profil w pamięci. Archiwum w IndexedDB używa osobnego klucza `replays`, trzech pozycji i limitu 8 MiB na pozycję. W trakcie gry zapisuje ostatni ukończony fragment co 300 kroków oraz przy zatrzymaniu i opuszczaniu sceny. Nagła utrata procesu może usunąć końcówkę po ostatnim zapisie. Po osiągnięciu limitu nagranie kończy się na ostatnim mieszczącym się fragmencie. Komunikat podaje jego końcowy krok. Wczytane pliki mają osobną kolejkę `replayImports` z tymi samymi limitami. Import zachowuje wszystkie trzy własne próby. Przełącznik historii znajduje się w ustawieniach.

Kroki liczą się od 1. Każdy wpis `changes` zmienia wyłącznie wymienione pola. Odległość do następnego wpisu i końcowe `steps` kodują powtórzenia. Puste zbiory i zerowy ruch jawnie kończą impuls. Brak pada, powrót do domyślnego dt i powrót do zwykłego czasu gracza koduje `null`. Odtwarzacz stosuje czas zapisany dla danego kroku, również przy hitstopie. Ruch myszy jest zapisywany w pikselach przed przemnożeniem przez czułość w PlayerController. Nagranie zachowuje również zmianę czułości lub odwrócenia osi Y podczas próby. Analogowy ruch z pada trafia do pliku po przetworzeniu przez Input. Decyzje ekranów wyboru runu i areny zapisują się przed następnym krokiem.

„Dalej” po wyczyszczeniu mapy, zwycięstwie lub śmierci jest zwykłym impulsem
`power2` w wejściu kroku. Nagranie zachowuje czas oczekiwania i ruch przed
potwierdzeniem. Bot runu wysyła impuls po `query('continueReady')`.

Wybór „Jeszcze raz” na arenie zapisuje się jako decyzja `retry`. Jeśli wybór węzła uruchomi ładowanie pokoju, odtwarzacz czeka na jego zakończenie przed kolejną decyzją, także gdy obie przypadają na ten sam krok.

## Źródła różnic

- Seed generowany z kryptograficznego RNG w main trafia do nagłówka. Sceny bez jawnego parametru seed zachowują własne wyprowadzenie seeda z początkowego stanu RNG. Wyzwanie tygodniowe korzysta z tygodnia zakodowanego w seedzie.
- Identyfikatory prób areny, misji oraz czas startu runu korzystają ze znacznika z nagłówka. Id endless służy również jako seed podsumowania nagród. Daty wpisów historii i aktualizacji profilu są metadanymi.
- Zegar klatek i hitstop zmieniają dt symulacji. Skupienie wylicza osobne dt gracza. Obie wartości są odtwarzane niezależnie od tempa renderu.
- Przy inicjalizacji misji main oczekuje na scene.init. Podczas ładowania kolejnego pokoju upływ czasu ładowania jest pomijany. Tryb fx i poziom jakości z nagrania decydują o fizyce drobnych dekoracji. Ciało dekoracji powstaje również po nieudanym odczycie modelu. Ustawienia błysków i głośności pochodzą z profilu oglądającego. Dane poziomu i kolejność tworzenia ciał Rapier pochodzą z definicji, a kosmetyczne ładowanie modeli oraz losowość VFX i audio pozostają poza zapisem.
- Sumy są 32-bitowym skrótem stanu po kroku. Pokój obejmuje pozycję, HP gracza, liczbę i sumę HP żywych wrogów, RNG i stan celów. Scena nadrzędna dodaje własne cele oraz RNG. Kontrola odbywa się domyślnie co 60 kroków. Przy ręcznym zatrzymaniu dochodzi kontrola ostatniego kroku. Zdarzenie podaje pierwszy zaobserwowany rozjazd z dokładnością do interwału. Inny build gry lub silnika fizyki może zmienić wynik. Numer buildu służy do identyfikacji wersji przy zgłoszeniu.
- Komendy diagnostyczne modyfikujące symulację bezpośrednio (np. teleportacja) i ręczne strojenie lil-gui omijają wejście symulacji. Takie ingerencje mogą wywołać rozjazd.
