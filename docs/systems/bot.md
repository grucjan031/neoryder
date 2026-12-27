# Bot misji fabularnych

Bot dobiera dystans walki i rytm uników do misji. Profile skalibrowano na seedzie `r24`. Przy podniesionej tarczy bot może podejść i użyć startowego pchnięcia. Na wąskich kładkach ogranicza uniki, a przy wagonie śledzi stan eskorty. Wynik dla innego seeda wymaga osobnego przebiegu.

W pomiarze lokalnym z seedem `r24` cztery misje CI smoke zajęły 44,6 s czasu rzeczywistego. Pomiar obejmuje uruchomienie skryptu npm i symulację, bez instalowania zależności na runnerze GitHub Actions.

### Diagnozy dla seeda r24

Na obecnej bazie odtworzono wejścia wcześniejszego bota i porównano każdą sumę stanu z nagraniem. Zgodne próbki: M09 assist 630/630, M13 assist 126/126, M15 normal 96/96, M18 normal 36/36, M19 normal 89/89, M20 normal 50/50 i assist 540/540. [Lokalne nagrania sprzed poprawek](../../bot-replays/przed-kal/)

- **M09.** Przy `cp-rampa` (182, 1, −1) bot utrzymywał dystans od przeciwnika zamiast wejść na rampę. Na tym odcinku idzie do punktu także pod ostrzałem. Oba warianty dochodzą do wyjścia.
- **M13.** Bot w assist utknął na `skrzydlo-pln` (98, 1, −3) przy aktywnych spotkaniach Obstawa i Wieza-wschodnia. Bliższe obejście przeciwnika w profilu flank pozwala przejść skrzydło. Profil dystansowy pozostaje skuteczny w próbie normalnej.
- **M15.** Bot szedł pod kładką (−5, 1, −4). Podejście schodami od zachodu i przejście górą na drugą stronę prowadzi do terminala. Po obronie bot czeka na 72-sekundowe otwarcie zastawki. Droga powrotna prowadzi przez drzwi przy x = 12 i południową klatkę schodową. Próba normalna kończy się przy szybie na wysokości 6,42 m.
- **M18.** Bezpośrednie podejście zza przegrody prowadziło obok schodów. Replay kończy się w kroku 2120 w (130,1; −31,6; 1,8). Bot omija przegrodę i wraca na oś schodów. Oba warianty dochodzą do wyjścia po istniejącej geometrii. [Replay upadku](../../bot-replays/normal/m18-strojenie-r24.neoreplay.json)
- **M19.** Na drugiej windzie (35, 56, 0) bot przerywał celowanie w trakcie dojazdu do środka platformy. Teraz pod ostrzałem celuje, odpycha bliskiego przeciwnika i wykonuje krótkie uniki na platformie. Oba warianty przeżywają jazdę.
- **M20.** Wcześniejszy assist oddalał się od konsoli do (−16, 2, −3). Bot broni się teraz wewnątrz promienia transferu. Obie próby kończą się śmiercią od ostrzału, odpowiednio w (0, 1, −2) i (1, 1, 2). Sterowanie nadal wymaga lepszej obrony podczas transferu. [Replay transferu](../../bot-replays/assist/m20-cisza-r24.neoreplay.json)

### Co wydłuża ukończone próby normalne

| Misje         | Odcinek i składnik różnicy względem modelu                                                                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M02, M06, M14 | Walka na dojściu do ogniw M02, przedpokoju M06 i przy dowódcy M14. Na odcinku dowódcy wróg jest widoczny przez 42,4 z 42,9 s. Model zakłada najszybsze czyszczenie blokujących spotkań spośród trzech ścieżek.                                  |
| M03           | Z 110,5 s przy terminalu 90,0 s stanowi postęp celu. Dalsza strata występuje przed terminalem, m.in. 44 s do przedpola, w tym 28 s kontaktu wzrokowego.                                                                                         |
| M04           | Model przewiduje 228 m jazdy, obsługę blokad i walkę z falami sabotażystów. Większość nadwyżki bota przypada na oczekiwanie wagonu na gracza oraz obecność wroga w promieniu blokady.                                                           |
| M07, M09, M13 | Do windy M07 prowadzi odcinek trwający 152 s. Przy bramie M09 wróg pozostaje widoczny przez 173 ze 199 s, a postęp celu rośnie przez 60 s. Na północnym skrzydle M13 te liczniki wynoszą 68 i 15 s z 92 s odcinka. Brąz uwzględnia pełne próby. |
| M12           | Bot obsługuje opcjonalne zabezpieczenia przed wejściem na schody. Przy lewym filtrze spędza 11,3 s, z czego sama interakcja zajmuje 2 s. Model sprawnego gracza prowadzi trasą bez dodatkowych zabezpieczeń.                                    |
| M15           | Bot wykorzystuje pełne 60 s na zakończenie celu magazynu i wraca do szybu przez peron oraz schody. Model przewiduje szybsze zakończenie walki i orientacyjną trasę.                                                                             |
| M17           | Na dojściach do trzech podstacji bot jednocześnie walczy. Przy hucie postęp celu zajmuje 3 z 27 s.                                                                                                                                              |
| M18           | Obejście przegrody, podejście do schodów i ogień przy węźle wydłużają trasę. Na odcinku węzła przeciwnik jest widoczny przez ponad 13 z 15,5 s.                                                                                                 |

Pełne rozbicie czasów i stany wagonu zawiera [raport kalibracji](../balance-na-czas.md).

`npm run bot:missions -- --all` uruchamia lokalnie 20 misji kampanii. Pojedynczą misję wybiera `--mission m12-sluza`. Domyślny seed to `r24`, a poziom trudności to `normal`. Parametry `--seed` i `--difficulty easy|normal|hard|nightmare` dotyczą nowej próby. Runner odblokowuje wymagane poprzednie misje w profilu w pamięci. Gracz ma startowy blaster. Każda decyzja ruchu, strzału i interakcji przechodzi przez wejście gracza w kroku 1/60 s.

`npm run bot:missions -- --all --assist` uruchamia kontrolne przejście. Gdy brama, cel lub boss zależy od spotkania, runner używa profilu trudności easy i zachowuje spotkania. Na pozostałych mapach używa opcji sceny peaceful. Zagrożenia środowiskowe, fizyka i skrypty celów nadal działają. Przy porównywaniu trudności trzeba uwzględnić tę różnicę.

Pełne serie z tym samym seedem i trudnością składają tabelę w `docs/bot-misje.md`. Pomiar kalibracyjny (normal, r24) zapisuje też `docs/bot-misje.json`. Każdy odcinek ma pozycję startową, liczbę kroków, liczbę kroków z widocznym wrogiem, liczbę kroków rosnącego postępu celu oraz rozkład stanów wagonu. Liczniki widoczności i postępu mogą obejmować te same klatki. Limit próby wynosi 900 s symulacji, niezależnie od zmieniających się medali.

Przy porażce runner podaje ostatni cel, pozycję i przyczynę zatrzymania. Plik w `bot-replays/normal/` albo `bot-replays/assist/` można otworzyć w konsoli debug poleceniem `replay load`, a następnie odtworzyć poleceniem `replay play 4`. Nagłówek `bot.peaceful` zachowuje ustawienie spotkań. Obecność `bot` odtwarza misję z `loadModels: false`, zgodnie z jej startem w Node. Parametry `debug=1&fx=lite` i stan profilu pochodzą z nagrania.

CI uruchamia `npm run bot:missions -- --smoke` dla czterech misji o najkrótszym czasie modelowym. Limit całego joba wynosi sześć minut. Każda porażka daje niezerowy kod wyjścia i plik do artefaktu. Długi test dwóch pełnych przejść M12 uruchamia się osobno poleceniem `node tests/bot/m12.mjs`. Test Playwright generuje własny dziesięciosekundowy plik bota i wczytuje go przez przeglądarkowy importer.

# Bot walki w runie

`npm run balance:run` przechodzi pełne runy bez przeglądarki: prawdziwa `RunScene` i `RoomScene`, Rapier, mapa sektora, nagrody, sklep, odpoczynek, boss. Bot steruje wyłącznie wejściem gracza (klawisze, przyciski, ruch myszy). Kod: `src/bot/fighter/`, zachowanie: `src/data/balance/fighterBot.json`, zestawy postaci dla poziomów 1–30: `src/data/balance/fighterKits.json`. Cele i wyniki: [combatBalance.md](combatBalance.md).

```
npm run balance:run -- --levels 1,10,20,30 --paths resonance,gunner,blade --skills average,good \
  --sectors kurogane,bulwar --difficulty hard --seeds 4 --jobs 4 --out perf-report/wynik.jsonl
npm run balance:run -- --summary perf-report/wynik.jsonl
```

Bez `--threat` każdy poziom gra na zagrożeniu z `threatByLevel`. Ten sam seed daje ten sam przebieg co do trafienia (`tests/unit/fighterBot.test.ts`). Run przerywa się, gdy pokój trwa ponad 420 s; liczy się wtedy jako przegrany i trafia do osobnej listy.

## Dwa poziomy umiejętności

|                                    | Średni          | Dobry           |
| ---------------------------------- | --------------- | --------------- |
| Reakcja / błąd celowania           | 0,30 s / 1,7°   | 0,20 s / 0,9°   |
| Parowanie, unik, wyjście ze strefy | 35% / 45% / 65% | 75% / 80% / 92% |
| Strzały w głowę                    | 18%             | 40%             |
| Reakcja na zapowiedź spoza kadru   | +0,35 s         | +0,12 s         |

`FightConfig.idle` zatrzymuje bota w miejscu do końca pierwszego pokoju; tak mierzy się start nowego gracza, który jeszcze nie rusza.

Błąd celowania ustawiono tak, żeby średni bot trafiał z karabinu ok. jedną trzecią strzałów. Dobry bot wybiera pokoje elitarne dopiero od 10. poziomu.

`--gear typical` zakłada ekwipunek typowy dla poziomu, `--gear max` komplet V zestawu ścieżki (górna granica); bez opcji bot nie nosi przedmiotów. Zestawy leżą w `fighterKits.json` (`gear`, `gearMax`), a ich poziomy wynikają z `npm run balance:gear`: gracz po każdym runie i misji bierze kartę przedmiotu, zakłada najlepszy komplet pod swoją ścieżkę, a resztę od razu łączy.

`--rooms run7` gra wszystkie walki na jednej mapie, a `--bosses boss1,…,boss6` podstawia bossa na końcu runu; obie opcje zmieniają pule tylko w pomiarze.

Bot widzi tylko wrogów z wolną linią wzroku, słyszy zapowiedzi i zna strefy na ziemi, a bez kontaktu idzie za wskazaniem minimapy. Strzelca w przysiadzie za osłoną nie widzi, a wychylonemu celuje w to, co wystaje. Na minę leżącą na jedynym przejściu wchodzi po 6 s bez wroga, bo nie umie jej rozbroić strzałem. Chowa się przy niskim zdrowiu, leczy się spellem, używa perków z zestawu i bierze implanty pasujące do ścieżki.

## Ograniczenia bota

- Nie planuje: nie wabi wrogów w wąskie przejścia, nie wybiera kolejności celów pod fale ani nie oszczędza spelli na elitę. Człowiek zagra lepiej tam, gdzie liczy się plan.
- Ostrzem utrzymuje kontakt lepiej niż człowiek: zawsze zna dystans i nie gubi celu po odrzucie. Wyniki ostrza są zawyżone, najbardziej na bossach.
- Bronią palną gra gorzej niż człowiek: strzela dopiero, gdy celownik leży na celu, nie kontroluje odrzutu serią i rzadko zmienia broń z powodu ciepła. Wyniki Strzelca są zaniżone.
- Nie używa elementów interaktywnych pokoi, gadżetów ani drużyny sojuszników, a egzekucje wykonuje tylko przy okazji zwykłych cięć.
- Zestaw postaci to jeden sensowny build na ścieżkę, nie najlepszy możliwy.
- Nie ocenia czytelności, strachu ani zmęczenia. Mówi, ile gracz ma pracy i kiedy ginie, a nie czy to przyjemne.

Porównuj wyniki przed i po zmianie, a nie z bezwzględną szansą człowieka.
