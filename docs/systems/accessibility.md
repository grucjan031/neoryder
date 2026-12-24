# Dostępność

W ustawieniach, w zakładce **Dostępność**, można włączyć napisy dźwięków. Początkowo są wyłączone. Rozmiar (100%, 125%, 150%) i tło (brak, półprzezroczyste, pełne) dotyczą też radia. Przy aktywnych napisach obie warstwy są przy dolnej krawędzi. Strzałka wskazuje źródło względem aktualnego kierunku patrzenia, jeśli scena udostępnia jego pozycję.

| Informacja                                             | Wcześniejszy wskaźnik                                                | Napis lub zachowanie                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Wróg zamierza uderzyć, celuje lub strzela poza ekranem | Animacja i ograniczony zasięgiem wskaźnik zagrożenia w HUD           | Zapowiedź ataku, celowanie, ciężki cios lub strzał, z kierunkiem przy znanej pozycji                |
| Wejście w skradanie, alarm                             | Wskaźniki obserwatorów, tekst misji. Muzyka zmienia stan             | „Strefa skradania”, „Alarm! Wykryto intruza”                                                        |
| Posiłki i fale                                         | Licznik fali lub wpis radia zależny od misji                         | Osobny komunikat posiłków i początku lub końca fali                                                 |
| Atak specjalny bossa                                   | Animacja, efekty wzorca i pasek bossa                                | Zapowiedź specjalnego ataku po identyfikatorze bossa                                                |
| Zapalnik, rozpoczęcie odliczania                       | Czas przy celu i na HUD misji                                        | Napis przy uzbrojeniu i rozpoczęciu odliczania                                                      |
| Sojusznik powalony lub wskrzeszony                     | Panel drużyny i kwestie sojuszników                                  | Napis o pomocy lub powrocie do walki                                                                |
| Pusta broń i temperatura                               | Broń korzysta z ciepła. Brak sygnału przeładowania pustego magazynka | Ostrzeżenie o temperaturze i przegrzaniu na tych samych progach co dźwięk                           |
| Okno parowania                                         | Zapowiedź ciosu, efekt po parowaniu                                  | Zapowiedź ciężkiego ciosu i potwierdzenie „Udane parowanie”. Osobny SFX otwarcia okna nie występuje |
| Kroki niewidocznego przeciwnika                        | Brak osobnego zdarzenia kroków przeciwnika w SFX                     | Wpis danych przewidziany dla takiego dźwięku. Ruch ukrytego wroga sam nie wyzwala napisu            |
| Eksplozja, blok, niskie zdrowie, niedostępna moc       | Efekty świata i HUD                                                  | Wybuch ze strzałką przy znanej pozycji oraz tekst stanu                                             |

Lista w `src/data/ui/soundCaptions.json` ustala tekst, czas ekspozycji, priorytet i kierunkowość. Trzy miejsca zajmują najwyższe priorytety. Powtórzenie odświeża istniejący wpis. Głośność ani dostępność urządzenia audio nie warunkują prezentacji.

Chór ma osobne napisy zapowiedzi i impulsu, również gdy takt słychać poza polem widzenia. Dzwonek przyjazdu windy i silnik mają napisy „Winda na przystanku” i „Winda rusza”. Miauczenie i pisk szczura wskazują kierunek w kryjówce i ustępują ostrzeżeniom. Radio i kwestie drużyny zachowują własne transkrypcje.

Minimapa odróżnia role kształtem, nie samym kolorem: koło, romb, korona, kwadrat, pierścień, brama; inne piętro to pusty znak z daszkiem. Opis znaków jest przy ustawieniu w zakładce **Rozgrywka**, razem z rozmiarem i stałą północą dla osób wrażliwych na obrót. Tarcza jest ozdobą dla czytnika ekranu (`aria-hidden`), bo te same informacje dają cele, napisy i pasek bossa. Jazda wieżyczki ma napis „Jadąca wieżyczka” z kierunkiem.

## Klawiatura

Strzałki obracają kamerę, WASD przesuwa gracza. J atakuje, K blokuje lub celuje z bronią, L rzuca ostrzem. Przypisania można zmienić w ustawieniach. Sprint oraz blok/celowanie mają osobne tryby „Przytrzymaj” i „Przełącz”. Utrata fokusu i pauza kasują przełączenia.

M otwiera plan kryjówki. Pod planem są przyciski stacji, w tym MISJE. Tab i Shift+Tab przechodzą między kontrolkami, strzałki wybierają elementy lub regulują wartości, Enter i Spacja uruchamiają przyciski. W ustawieniach Escape podczas przypisywania anuluje oczekiwanie na klawisz. Wybór zakładek obsługuje także Home i End.

Escape na ekranie wyboru zestawu we freeplay i w Nieskończonej strefie wraca do kryjówki. Między falami można wybrać implant albo użyć Escape, żeby pominąć opcjonalną nagrodę.
