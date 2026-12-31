# Zdarzenia na trasie

W Kurogane i na Bulwarze znak `!` otwiera krótką scenę tekstową. Wyzwania korzystają z mapy sektora. Misje i tryby aren omijają zdarzenia.

## Dane i losowanie

`src/data/runEvents/*.json` zawiera opisy, warunki i ważone wyniki 2–3 opcji. `runBoons.json` definiuje modyfikatory do końca runu. Schematy w `src/world/runEventSchema.ts` wymagają unikalnych id, opcji bez warunków oraz pokrycia kosztów i wymagań. Napisy i nakładki EN opisuje [lokalizacja](localization.md).

Ilustracje leżą w `public/assets/ui/events/<id>.webp` (4:5, 880×1100, styl komiksowy jak ekrany ładowania). Zdarzenie bez pliku pokazuje znak `!`. Na obrazku nie ma czytelnego tekstu, a czerwień, cyan i magenta zachowują zarezerwowane znaczenie.

`pickEvent` filtruje sektor i minimalną warstwę. Wybiera po id z uporządkowanej puli bez rozstrzygniętych zdarzeń, a po jej wyczerpaniu dopuszcza powtórki. Fork `event:<nodeId>` ustala sytuację, a `event:<nodeId>:<choiceId>` ustala wynik i implanty. Wymóg zdrowia oznacza ściśle więcej niż podany ułamek maksimum.

## Skutki

- Zdrowie mieści się między 1 a maksimum. Zmiany maksimum dodają przyrost lub przycinają bieżące HP. Modyfikatory `boon:<id>` działają raz na obu instancjach Stats gracza.
- Implant pochodzi z nieposiadanych sztuk żądanej rzadkości lub kolejno niższych. Pusta pula daje `economy.emptyRewardCredits`. Losowa strata chroni epicki implant, jeśli jest inny. Ulepszenie korzysta z tych samych par co odpoczynek.
- Kolejne `nextFight` mnożą budżety i kredyty za zabójstwa. Wystarczy jedna premia do rzadkości. Najbliższa walka lub elita zużywa efekt. Kopia sektora pozwala zwiększyć liczbę fal przy dużym budżecie. Każda oferta awansuje o jeden stopień, jeśli jest wolny implant.

## Przepływ i próba w 30 sekund

Na mapie otwórz `?scene=run&debug=1&seed=z1&event=bountyScreen` i naciśnij 1. Przed decyzją odświeżenie przywraca mapę i ten sam wybór. Wybierz „Pomachaj do kamery”. Po rozstrzygnięciu od razu zapisuje się pełny stan zwykłego runu. Odświeżenie na wyniku wraca na mapę z premią i zaliczonym węzłem. „Dalej” prowadzi na tę samą mapę. Sprawdź plakietki także w menu ulepszeń. Rozstrzygnięte zdarzenie liczy się w podsumowaniu jak sklep i odpoczynek, więc trasa ze zdarzeniem daje tyle samo doświadczenia i NOX za przystanki.
