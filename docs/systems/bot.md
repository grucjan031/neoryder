# Bot misji fabularnych

Bot dobiera dystans walki i rytm uników do misji. Profile skalibrowano na seedzie `r24`. Przy podniesionej tarczy bot może podejść i użyć startowego pchnięcia. Na wąskich kładkach ogranicza uniki, a przy wagonie śledzi stan eskorty. Wynik dla innego seeda wymaga osobnego przebiegu.

W pomiarze lokalnym z seedem `r24` cztery misje CI smoke zajęły 44,6 s czasu rzeczywistego. Pomiar obejmuje uruchomienie skryptu npm i symulację, bez instalowania zależności na runnerze GitHub Actions.

### Diagnozy dla seeda r24

- **M09 i M13** są przechodnie na Normalnym. W assist bot przekracza limit przy rampie M09 i zatrzymuje się podczas walki na północnym skrzydle M13.
- **M15** zatrzymuje oba warianty przy obronie łączności podczas spotkania na kładce. W próbach z dłuższym oczekiwaniem terminal Bajta został zniszczony.
- **M18** wymaga sprawdzenia granicy mapy przy punkcie przed placem. Na Normalnym bot spadł do wysokości −32 m. W assist ukończył misję. [Replay upadku](../../bot-replays/normal/m18-strojenie-r24.neoreplay.json)
- **M19** kończy się śmiercią na drugiej windzie podczas walki. W assist bot dojeżdża do wyjścia.
- **M20** zatrzymuje bot na transferze wymagającym utrzymania zasięgu konsoli i obrony przed hakerami. Na Normalnym bot ginie, a w assist wyczerpuje 540 s. Przyczyna przerwania samego transferu wymaga dalszego sprawdzenia. [Replay transferu](../../bot-replays/assist/m20-cisza-r24.neoreplay.json)

`npm run bot:missions -- --all` uruchamia lokalnie 20 misji kampanii. Pojedynczą misję wybiera `--mission m12-sluza`. Domyślny seed to `r24`, a poziom trudności to `normal`. Parametry `--seed` i `--difficulty easy|normal|hard|nightmare` dotyczą nowej próby. Runner odblokowuje wymagane poprzednie misje w profilu w pamięci. Gracz ma startowy blaster. Każda decyzja ruchu, strzału i interakcji przechodzi przez wejście gracza w kroku 1/60 s.

`npm run bot:missions -- --all --assist` uruchamia kontrolne przejście. Gdy brama, cel lub boss zależy od spotkania, runner używa profilu trudności easy i zachowuje spotkania. Na pozostałych mapach używa opcji sceny peaceful. Zagrożenia środowiskowe, fizyka i skrypty celów nadal działają. Przy porównywaniu trudności trzeba uwzględnić tę różnicę.

Pełne serie z tym samym seedem i trudnością składają tabelę w `docs/bot-misje.md`. Czas jest liczbą kroków symulacji pomnożoną przez ich długość. Limit wynosi trzykrotność złota na bieżącej gałęzi. Model odtwarza obliczenia z rewizji `2faa7cf4` na aktualnych danych misji. Różnica do złota uwzględnia również to, że ta gałąź zawiera wcześniejszą tabelę progów.

Przy porażce runner podaje ostatni cel, pozycję i przyczynę zatrzymania. Plik w `bot-replays/normal/` albo `bot-replays/assist/` można otworzyć w konsoli debug poleceniem `replay load`, a następnie odtworzyć poleceniem `replay play 4`. Nagłówek `bot.peaceful` zachowuje ustawienie spotkań. Obecność `bot` odtwarza misję z `loadModels: false`, zgodnie z jej startem w Node. Parametry `debug=1&fx=lite` i stan profilu pochodzą z nagrania.

CI uruchamia `npm run bot:missions -- --smoke` dla czterech misji o najkrótszym czasie modelowym. Limit całego joba wynosi sześć minut. Każda porażka daje niezerowy kod wyjścia i plik do artefaktu. Długi test dwóch pełnych przejść M12 uruchamia się osobno poleceniem `node tests/bot/m12.mjs`. Test Playwright generuje własny dziesięciosekundowy plik bota i wczytuje go przez przeglądarkowy importer.
