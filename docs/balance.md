# Balans F2 — symulacja TTK

Data wygenerowania (UTC): 2026-12-30. Generator: `npm run balance`.

**Bramka: ZALICZONA** (TTK paczki 5 wrogów, otwarta przestrzeń). Poza przedziałem: brak. Wariant przy ścianie jest informacyjny i nie wpływa na bramkę (w przedziale: NIE).
Miara: dla każdego wroga każda ścieżka musi mieć TTK paczki w [mediana / 2, mediana × 2]. Nieskończony TTK nie zalicza bramki. Ocena używa pełnej precyzji, tabele zaokrąglają do 0,001 s.

## Założenia

- Prawdziwe Weapon, createPower, PlasmaBlade, DamageSystem, StatusSystem, PlayerEnergy i Stats; stały krok SIM_DT = 1/60 s (0.017 s), limit 120 s na parę. Bez renderu, DOM i inicjalizacji Rapier.
- **TTK paczki:** czas zabicia 5 wrogów danego typu po kolei. Po śmierci kolejny pojawia się natychmiast w tym samym miejscu (świeże HP); ciepło broni, odnowienia, energia gracza i zegary przechodzą między celami, a statusy znikają z martwym celem. Kolejny cel nie dostaje cięcia ostrza, które zabiło poprzednika (jedno cięcie = jeden cel). To miara tempa czyszczenia fali. Pojedyncze TTK (jeden cel) zostaje w tabelach informacyjnie: karze bronie zabijające jednym strzałem (1/60 s wobec 0,4 s ostrza).
- 100% celności. Nieruchomy cel w zasięgu każdego narzędzia; brak czasu dojścia, lotu pocisku i odrzucania celu poza zasięg. Trafienia w korpus (mnożnik hurtboxa drona z danych), bez premii za głowę.
- Wszystkie śruty trafiają. Zgodnie z idealizacją briefu adapter sumuje na jednym celu także wszystkie przebicia z pierceFalloff. To optymistyczne skupienie obrażeń wielu celów: w grze ProjectileSystem nie trafia ponownie tej samej encji. Łańcuch mocy zachowuje własną regułę bez powtórzeń, więc na pojedynczym celu nie przeskakuje.
- Tarczownik atakowany z flanki: tarcza pominięta. Egzekutor nie paruje. Cel nie kontratakuje; ogłuszenie i wyładowanie obsługuje StatusSystem. Wyładowanie przeciążenia nie rani nosiciela, więc bez sąsiednich celów nie dodaje DPS.
- Każda para zaczyna z pełnym HP celu, pełną energią (100), zimną bronią, bez cooldownów i statusów. Bazy jak na arenie: regeneracja energii 25/s (po opóźnieniu z tuning.ts po każdym wydatku), pojemność ciepła 100, chłodzenie 45/s. Bez implantów i synergii.
- Półautomat ponawia wciśnięcie tak szybko, jak pozwala cooldown (zwolnienie spustu bez przesuwania zegarów przez cool(0)). Combo lekkie buforuje kolejne kliknięcia. Ciężki atak to rzeczywiste przytrzymanie i puszczenie po naładowaniu; zawiera poprzedzający go lekki cios wynikający z PlasmaBlade.
- Czas od wejścia do symulacji do końca kroku ostatniego zabójstwa; pierwsze natychmiastowe trafienie ma TTK 1/60 s, nigdy 0. To czas symulacji, bez pauz prezentacyjnego hitstopu i slowmo. DPS = faktycznie zdjęte HP / czas do końca starcia (bez overkill); przy ∞ DPS = zdjęte HP / pełny limit.
- Ostrze: lepszy TTK combo lub ciężkiego z loadout blade. Strzelec: najlepsza pojedyncza broń loadout gunner, bez przełączania podczas walki. Moc: wszystkie ofensywne moce loadout resonance, oba sloty ponawiane w każdym kroku ze wspólną energią; sprawdzane wszystkie stałe priorytety slotów i wybierany najlepszy wynik dla wroga (osobno dla paczki i dla pojedynczego celu).
- Spelle z pociskami, przywołańcami i obszarem mierzy osobno `npm run balance:spells` ([wyniki](balance-spelle.md)).
- Moce bez obrażeń pomijane; nieobsługiwany rodzaj mocy pomijany z ostrzeżeniem. Błędy walidacji danych gry nadal przerywają ładowanie.
- Wariant przy ścianie (0 m za celem, wall-slam w następnym kroku) jest informacyjny: nagroda za grę pozycyjną, nie część bramki. Ma osobną medianę.

## Ścieżki — TTK paczki ×5, otwarta przestrzeń (bramka)

| Wróg           | Ostrze paczki (s) | Moc paczki (s) | Strzelec paczki (s) | Mediana (s) | Ostrze / mediana | Moc / mediana | Strzelec / mediana | W przedziale |
| -------------- | ----------------: | -------------: | ------------------: | ----------: | ---------------: | ------------: | -----------------: | ------------ |
| absorber       |             3.083 |          2.817 |               1.917 |       2.817 |            1.095 |         1.000 |              0.680 | TAK          |
| assaulter      |             3.083 |          2.117 |               1.917 |       2.117 |            1.457 |         1.000 |              0.906 | TAK          |
| bastion        |             3.083 |          2.817 |               2.417 |       2.817 |            1.095 |         1.000 |              0.858 | TAK          |
| bladeDancer    |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| blinker        |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| bombDrone      |             0.917 |          1.217 |               0.917 |       0.917 |            1.000 |         1.327 |              1.000 | TAK          |
| bomber         |             1.583 |          2.117 |               1.417 |       1.583 |            1.000 |         1.337 |              0.895 | TAK          |
| broodMother    |             3.083 |          2.817 |               2.417 |       2.817 |            1.095 |         1.000 |              0.858 | TAK          |
| caller         |             1.583 |          2.117 |               1.417 |       1.583 |            1.000 |         1.337 |              0.895 | TAK          |
| carapace       |             4.917 |         10.033 |               5.317 |       5.317 |            0.925 |         1.887 |              1.000 | TAK          |
| chainer        |             3.083 |          2.817 |               1.917 |       2.817 |            1.095 |         1.000 |              0.680 | TAK          |
| chimera        |             8.250 |         22.033 |              11.017 |      11.017 |            0.749 |         2.000 |              1.000 | TAK          |
| colossus       |             3.083 |          2.817 |               2.917 |       2.917 |            1.057 |         0.966 |              1.000 | TAK          |
| crawler        |             0.917 |          1.217 |               0.917 |       0.917 |            1.000 |         1.327 |              1.000 | TAK          |
| crusher        |             3.083 |          2.817 |               2.917 |       2.917 |            1.057 |         0.966 |              1.000 | TAK          |
| drone          |             0.917 |          1.217 |               0.917 |       0.917 |            1.000 |         1.327 |              1.000 | TAK          |
| engineer       |             3.083 |          2.117 |               1.917 |       2.117 |            1.457 |         1.000 |              0.906 | TAK          |
| engineerTurret |             1.583 |          2.117 |               1.417 |       1.583 |            1.000 |         1.337 |              0.895 | TAK          |
| executor       |             8.250 |         22.033 |              11.017 |      11.017 |            0.749 |         2.000 |              1.000 | TAK          |
| flamer         |             3.083 |          2.117 |               1.917 |       2.117 |            1.457 |         1.000 |              0.906 | TAK          |
| grenadier      |             3.083 |          2.117 |               1.917 |       2.117 |            1.457 |         1.000 |              0.906 | TAK          |
| gunner         |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| hacker         |             0.917 |          1.217 |               0.917 |       0.917 |            1.000 |         1.327 |              1.000 | TAK          |
| heavyGunner    |             3.083 |          2.817 |               2.417 |       2.817 |            1.095 |         1.000 |              0.858 | TAK          |
| helixGuard     |             2.083 |          2.817 |               1.917 |       2.083 |            1.000 |         1.352 |              0.920 | TAK          |
| helixMedic     |             1.583 |          1.217 |               0.917 |       1.217 |            1.301 |         1.000 |              0.753 | TAK          |
| hunter         |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| illusionist    |             3.083 |          2.117 |               1.917 |       2.117 |            1.457 |         1.000 |              0.906 | TAK          |
| jammer         |             3.083 |          2.117 |               1.917 |       2.117 |            1.457 |         1.000 |              0.906 | TAK          |
| laserTurret    |             3.083 |          2.817 |               2.417 |       2.817 |            1.095 |         1.000 |              0.858 | TAK          |
| leaper         |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| minelayer      |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| monk           |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| mortarman      |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| netter         |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| pistolero      |             1.583 |          1.217 |               0.917 |       1.217 |            1.301 |         1.000 |              0.753 | TAK          |
| poisoner       |             1.583 |          1.217 |               0.917 |       1.217 |            1.301 |         1.000 |              0.753 | TAK          |
| ram            |             4.250 |          5.233 |               2.917 |       4.250 |            1.000 |         1.231 |              0.686 | TAK          |
| rocketeer      |             3.083 |          2.817 |               2.417 |       2.817 |            1.095 |         1.000 |              0.858 | TAK          |
| rozstrojony    |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| sentinelMech   |             8.750 |         22.033 |              11.017 |      11.017 |            0.794 |         2.000 |              1.000 | TAK          |
| shade          |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| shieldDrone    |             1.583 |          1.217 |               0.917 |       1.217 |            1.301 |         1.000 |              0.753 | TAK          |
| shielder       |             3.083 |          2.817 |               2.917 |       2.917 |            1.057 |         0.966 |              1.000 | TAK          |
| shotgunner     |             3.083 |          2.117 |               1.917 |       2.117 |            1.457 |         1.000 |              0.906 | TAK          |
| signaler       |             1.583 |          2.117 |               1.417 |       1.583 |            1.000 |         1.337 |              0.895 | TAK          |
| sniper         |             1.583 |          1.217 |               1.417 |       1.417 |            1.118 |         0.859 |              1.000 | TAK          |
| spider         |             3.083 |          2.117 |               1.917 |       2.117 |            1.457 |         1.000 |              0.906 | TAK          |
| spotter        |             1.583 |          2.117 |               1.417 |       1.583 |            1.000 |         1.337 |              0.895 | TAK          |
| swarmNest      |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |
| tunnelRat      |             1.583 |          1.217 |               0.917 |       1.217 |            1.301 |         1.000 |              0.753 | TAK          |
| turret         |             3.083 |          2.817 |               2.417 |       2.817 |            1.095 |         1.000 |              0.858 | TAK          |
| warden         |             2.083 |          2.117 |               1.417 |       2.083 |            1.000 |         1.016 |              0.680 | TAK          |

| Wróg           | Wybrane ostrze    | Priorytet mocy (oba sloty) | Wybrana broń |
| -------------- | ----------------- | -------------------------- | ------------ |
| absorber       | plasmaBlade:combo | chain → push               | rifle        |
| assaulter      | plasmaBlade:combo | chain → push               | rifle        |
| bastion        | plasmaBlade:combo | chain → push               | rifle        |
| bladeDancer    | plasmaBlade:combo | chain → push               | rifle        |
| blinker        | plasmaBlade:combo | chain → push               | rifle        |
| bombDrone      | plasmaBlade:combo | push → chain               | rifle        |
| bomber         | plasmaBlade:combo | chain → push               | rifle        |
| broodMother    | plasmaBlade:combo | chain → push               | rifle        |
| caller         | plasmaBlade:combo | chain → push               | rifle        |
| carapace       | plasmaBlade:combo | chain → push               | rifle        |
| chainer        | plasmaBlade:combo | chain → push               | rifle        |
| chimera        | plasmaBlade:combo | chain → push               | scatter      |
| colossus       | plasmaBlade:combo | chain → push               | rifle        |
| crawler        | plasmaBlade:combo | push → chain               | rifle        |
| crusher        | plasmaBlade:combo | chain → push               | rifle        |
| drone          | plasmaBlade:combo | push → chain               | rifle        |
| engineer       | plasmaBlade:combo | chain → push               | rifle        |
| engineerTurret | plasmaBlade:combo | chain → push               | rifle        |
| executor       | plasmaBlade:combo | chain → push               | scatter      |
| flamer         | plasmaBlade:combo | chain → push               | rifle        |
| grenadier      | plasmaBlade:combo | chain → push               | rifle        |
| gunner         | plasmaBlade:combo | chain → push               | rifle        |
| hacker         | plasmaBlade:combo | push → chain               | rifle        |
| heavyGunner    | plasmaBlade:combo | chain → push               | rifle        |
| helixGuard     | plasmaBlade:combo | chain → push               | rifle        |
| helixMedic     | plasmaBlade:combo | push → chain               | rifle        |
| hunter         | plasmaBlade:combo | chain → push               | rifle        |
| illusionist    | plasmaBlade:combo | chain → push               | rifle        |
| jammer         | plasmaBlade:combo | chain → push               | rifle        |
| laserTurret    | plasmaBlade:combo | chain → push               | rifle        |
| leaper         | plasmaBlade:combo | chain → push               | rifle        |
| minelayer      | plasmaBlade:combo | chain → push               | rifle        |
| monk           | plasmaBlade:combo | chain → push               | rifle        |
| mortarman      | plasmaBlade:combo | chain → push               | rifle        |
| netter         | plasmaBlade:combo | chain → push               | rifle        |
| pistolero      | plasmaBlade:combo | push → chain               | rifle        |
| poisoner       | plasmaBlade:combo | push → chain               | rifle        |
| ram            | plasmaBlade:combo | chain → push               | rifle        |
| rocketeer      | plasmaBlade:combo | chain → push               | rifle        |
| rozstrojony    | plasmaBlade:combo | chain → push               | rifle        |
| sentinelMech   | plasmaBlade:combo | chain → push               | scatter      |
| shade          | plasmaBlade:combo | chain → push               | rifle        |
| shieldDrone    | plasmaBlade:combo | push → chain               | rifle        |
| shielder       | plasmaBlade:combo | chain → push               | rifle        |
| shotgunner     | plasmaBlade:combo | chain → push               | rifle        |
| signaler       | plasmaBlade:combo | chain → push               | rifle        |
| sniper         | plasmaBlade:combo | push → chain               | rifle        |
| spider         | plasmaBlade:combo | chain → push               | rifle        |
| spotter        | plasmaBlade:combo | chain → push               | rifle        |
| swarmNest      | plasmaBlade:combo | chain → push               | rifle        |
| tunnelRat      | plasmaBlade:combo | push → chain               | rifle        |
| turret         | plasmaBlade:combo | chain → push               | rifle        |
| warden         | plasmaBlade:combo | chain → push               | rifle        |

## Ścieżki — pojedyncze TTK, otwarta przestrzeń (informacyjnie)

| Wróg           | Ostrze TTK (s) | Moc TTK (s) | Strzelec TTK (s) | Mediana (s) | Ostrze / mediana | Moc / mediana | Strzelec / mediana | W przedziale |
| -------------- | -------------: | ----------: | ---------------: | ----------: | ---------------: | ------------: | -----------------: | ------------ |
| absorber       |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| assaulter      |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| bastion        |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| bladeDancer    |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| blinker        |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| bombDrone      |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| bomber         |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| broodMother    |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| caller         |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| carapace       |          0.917 |       0.617 |            0.683 |       0.683 |            1.341 |         0.902 |              1.000 | TAK          |
| chainer        |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| chimera        |          1.583 |       0.717 |            1.317 |       1.317 |            1.203 |         0.544 |              1.000 | TAK          |
| colossus       |          0.417 |       0.017 |            0.517 |       0.417 |            1.000 |         0.040 |              1.240 | NIE          |
| crawler        |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| crusher        |          0.417 |       0.017 |            0.517 |       0.417 |            1.000 |         0.040 |              1.240 | NIE          |
| drone          |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| engineer       |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| engineerTurret |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| executor       |          1.583 |       0.717 |            1.317 |       1.317 |            1.203 |         0.544 |              1.000 | TAK          |
| flamer         |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| grenadier      |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| gunner         |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| hacker         |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| heavyGunner    |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| helixGuard     |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| helixMedic     |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| hunter         |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| illusionist    |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| jammer         |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| laserTurret    |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| leaper         |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| minelayer      |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| monk           |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| mortarman      |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| netter         |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| pistolero      |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| poisoner       |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| ram            |          0.667 |       0.017 |            0.517 |       0.517 |            1.290 |         0.032 |              1.000 | NIE          |
| rocketeer      |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| rozstrojony    |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| sentinelMech   |          1.583 |       1.217 |            1.317 |       1.317 |            1.203 |         0.924 |              1.000 | TAK          |
| shade          |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| shieldDrone    |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| shielder       |          0.417 |       0.017 |            0.517 |       0.417 |            1.000 |         0.040 |              1.240 | NIE          |
| shotgunner     |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| signaler       |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| sniper         |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| spider         |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| spotter        |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| swarmNest      |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| tunnelRat      |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| turret         |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| warden         |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |

| Wróg           | Wybrane ostrze    | Priorytet mocy (oba sloty) | Wybrana broń |
| -------------- | ----------------- | -------------------------- | ------------ |
| absorber       | plasmaBlade:combo | chain → push               | scatter      |
| assaulter      | plasmaBlade:combo | chain → push               | scatter      |
| bastion        | plasmaBlade:combo | chain → push               | scatter      |
| bladeDancer    | plasmaBlade:combo | chain → push               | scatter      |
| blinker        | plasmaBlade:combo | chain → push               | scatter      |
| bombDrone      | plasmaBlade:combo | chain → push               | scatter      |
| bomber         | plasmaBlade:combo | chain → push               | scatter      |
| broodMother    | plasmaBlade:combo | chain → push               | scatter      |
| caller         | plasmaBlade:combo | chain → push               | scatter      |
| carapace       | plasmaBlade:combo | chain → push               | scatter      |
| chainer        | plasmaBlade:combo | chain → push               | scatter      |
| chimera        | plasmaBlade:combo | chain → push               | rifle        |
| colossus       | plasmaBlade:combo | chain → push               | rifle        |
| crawler        | plasmaBlade:combo | chain → push               | scatter      |
| crusher        | plasmaBlade:combo | chain → push               | rifle        |
| drone          | plasmaBlade:combo | chain → push               | scatter      |
| engineer       | plasmaBlade:combo | chain → push               | scatter      |
| engineerTurret | plasmaBlade:combo | chain → push               | scatter      |
| executor       | plasmaBlade:combo | chain → push               | rifle        |
| flamer         | plasmaBlade:combo | chain → push               | scatter      |
| grenadier      | plasmaBlade:combo | chain → push               | scatter      |
| gunner         | plasmaBlade:combo | chain → push               | scatter      |
| hacker         | plasmaBlade:combo | chain → push               | scatter      |
| heavyGunner    | plasmaBlade:combo | chain → push               | scatter      |
| helixGuard     | plasmaBlade:combo | chain → push               | scatter      |
| helixMedic     | plasmaBlade:combo | chain → push               | scatter      |
| hunter         | plasmaBlade:combo | chain → push               | scatter      |
| illusionist    | plasmaBlade:combo | chain → push               | scatter      |
| jammer         | plasmaBlade:combo | chain → push               | scatter      |
| laserTurret    | plasmaBlade:combo | chain → push               | scatter      |
| leaper         | plasmaBlade:combo | chain → push               | scatter      |
| minelayer      | plasmaBlade:combo | chain → push               | scatter      |
| monk           | plasmaBlade:combo | chain → push               | scatter      |
| mortarman      | plasmaBlade:combo | chain → push               | scatter      |
| netter         | plasmaBlade:combo | chain → push               | scatter      |
| pistolero      | plasmaBlade:combo | chain → push               | scatter      |
| poisoner       | plasmaBlade:combo | chain → push               | scatter      |
| ram            | plasmaBlade:heavy | chain → push               | rifle        |
| rocketeer      | plasmaBlade:combo | chain → push               | scatter      |
| rozstrojony    | plasmaBlade:combo | chain → push               | scatter      |
| sentinelMech   | plasmaBlade:combo | chain → push               | rifle        |
| shade          | plasmaBlade:combo | chain → push               | scatter      |
| shieldDrone    | plasmaBlade:combo | chain → push               | scatter      |
| shielder       | plasmaBlade:combo | chain → push               | rifle        |
| shotgunner     | plasmaBlade:combo | chain → push               | scatter      |
| signaler       | plasmaBlade:combo | chain → push               | scatter      |
| sniper         | plasmaBlade:combo | chain → push               | scatter      |
| spider         | plasmaBlade:combo | chain → push               | scatter      |
| spotter        | plasmaBlade:combo | chain → push               | scatter      |
| swarmNest      | plasmaBlade:combo | chain → push               | scatter      |
| tunnelRat      | plasmaBlade:combo | chain → push               | scatter      |
| turret         | plasmaBlade:combo | chain → push               | scatter      |
| warden         | plasmaBlade:combo | chain → push               | scatter      |

## Każda broń, moc i ostrze — otwarta przestrzeń

| Narzędzie                                | Wróg           | TTK (s) | DPS (HP/s) | TTK paczki ×5 (s) | DPS paczki (HP/s) |
| ---------------------------------------- | -------------- | ------: | ---------: | ----------------: | ----------------: |
| ACR-X (acrX)                             | absorber       |   0.317 |    202.105 |             1.917 |           166.957 |
| ACR-X (acrX)                             | assaulter      |   0.317 |    189.474 |             1.917 |           156.522 |
| ACR-X (acrX)                             | bastion        |   0.417 |    168.000 |             2.417 |           144.828 |
| ACR-X (acrX)                             | bladeDancer    |   0.217 |    193.846 |             1.417 |           148.235 |
| ACR-X (acrX)                             | blinker        |   0.217 |    193.846 |             1.417 |           148.235 |
| ACR-X (acrX)                             | bombDrone      |   0.117 |    171.429 |             0.917 |           109.091 |
| ACR-X (acrX)                             | bomber         |   0.217 |    184.615 |             1.417 |           141.176 |
| ACR-X (acrX)                             | broodMother    |   0.417 |    192.000 |             2.417 |           165.517 |
| ACR-X (acrX)                             | caller         |   0.217 |    184.615 |             1.417 |           141.176 |
| ACR-X (acrX)                             | carapace       |   0.717 |    167.442 |             4.867 |           123.288 |
| ACR-X (acrX)                             | chainer        |   0.317 |    195.789 |             1.917 |           161.739 |
| ACR-X (acrX)                             | chimera        |   1.217 |    180.822 |             8.317 |           132.265 |
| ACR-X (acrX)                             | colossus       |   0.517 |    174.194 |             2.917 |           154.286 |
| ACR-X (acrX)                             | crawler        |   0.117 |    154.286 |             0.917 |            98.182 |
| ACR-X (acrX)                             | crusher        |   0.417 |    204.000 |             2.417 |           175.862 |
| ACR-X (acrX)                             | drone          |   0.117 |    154.286 |             0.917 |            98.182 |
| ACR-X (acrX)                             | engineer       |   0.317 |    173.684 |             1.917 |           143.478 |
| ACR-X (acrX)                             | engineerTurret |   0.217 |    184.615 |             1.417 |           141.176 |
| ACR-X (acrX)                             | executor       |   1.217 |    180.822 |             8.317 |           132.265 |
| ACR-X (acrX)                             | flamer         |   0.317 |    189.474 |             1.917 |           156.522 |
| ACR-X (acrX)                             | grenadier      |   0.317 |    173.684 |             1.917 |           143.478 |
| ACR-X (acrX)                             | gunner         |   0.217 |    207.692 |             1.417 |           158.824 |
| ACR-X (acrX)                             | hacker         |   0.117 |    205.714 |             0.917 |           130.909 |
| ACR-X (acrX)                             | heavyGunner    |   0.417 |    192.000 |             2.417 |           165.517 |
| ACR-X (acrX)                             | helixGuard     |   0.317 |    205.263 |             1.917 |           169.565 |
| ACR-X (acrX)                             | helixMedic     |   0.117 |    274.286 |             0.917 |           174.545 |
| ACR-X (acrX)                             | hunter         |   0.217 |    221.538 |             1.417 |           169.412 |
| ACR-X (acrX)                             | illusionist    |   0.317 |    173.684 |             1.917 |           143.478 |
| ACR-X (acrX)                             | jammer         |   0.317 |    173.684 |             1.917 |           143.478 |
| ACR-X (acrX)                             | laserTurret    |   0.417 |    192.000 |             2.417 |           165.517 |
| ACR-X (acrX)                             | leaper         |   0.217 |    203.077 |             1.417 |           155.294 |
| ACR-X (acrX)                             | minelayer      |   0.217 |    193.846 |             1.417 |           148.235 |
| ACR-X (acrX)                             | monk           |   0.217 |    212.308 |             1.417 |           162.353 |
| ACR-X (acrX)                             | mortarman      |   0.217 |    230.769 |             1.417 |           176.471 |
| ACR-X (acrX)                             | netter         |   0.217 |    221.538 |             1.417 |           169.412 |
| ACR-X (acrX)                             | pistolero      |   0.117 |    257.143 |             0.917 |           163.636 |
| ACR-X (acrX)                             | poisoner       |   0.117 |    274.286 |             0.917 |           174.545 |
| ACR-X (acrX)                             | ram            |   0.517 |    193.548 |             2.917 |           171.429 |
| ACR-X (acrX)                             | rocketeer      |   0.417 |    168.000 |             2.417 |           144.828 |
| ACR-X (acrX)                             | rozstrojony    |   0.217 |    207.692 |             1.417 |           158.824 |
| ACR-X (acrX)                             | sentinelMech   |   1.317 |    170.886 |             8.817 |           127.599 |
| ACR-X (acrX)                             | shade          |   0.217 |    230.769 |             1.417 |           176.471 |
| ACR-X (acrX)                             | shieldDrone    |   0.117 |    257.143 |             0.917 |           163.636 |
| ACR-X (acrX)                             | shielder       |   0.517 |    174.194 |             2.917 |           154.286 |
| ACR-X (acrX)                             | shotgunner     |   0.317 |    164.211 |             1.917 |           135.652 |
| ACR-X (acrX)                             | signaler       |   0.217 |    184.615 |             1.417 |           141.176 |
| ACR-X (acrX)                             | sniper         |   0.217 |    161.538 |             1.417 |           123.529 |
| ACR-X (acrX)                             | spider         |   0.317 |    173.684 |             1.917 |           143.478 |
| ACR-X (acrX)                             | spotter        |   0.217 |    175.385 |             1.417 |           134.118 |
| ACR-X (acrX)                             | swarmNest      |   0.217 |    193.846 |             1.417 |           148.235 |
| ACR-X (acrX)                             | tunnelRat      |   0.117 |    222.857 |             0.917 |           141.818 |
| ACR-X (acrX)                             | turret         |   0.417 |    168.000 |             2.417 |           144.828 |
| ACR-X (acrX)                             | warden         |   0.217 |    207.692 |             1.417 |           158.824 |
| AK-94 (ak94)                             | absorber       |   0.317 |    202.105 |             1.917 |           166.957 |
| AK-94 (ak94)                             | assaulter      |   0.317 |    189.474 |             1.917 |           156.522 |
| AK-94 (ak94)                             | bastion        |   0.317 |    221.053 |             1.917 |           182.609 |
| AK-94 (ak94)                             | bladeDancer    |   0.217 |    193.846 |             1.417 |           148.235 |
| AK-94 (ak94)                             | blinker        |   0.217 |    193.846 |             1.417 |           148.235 |
| AK-94 (ak94)                             | bombDrone      |   0.117 |    171.429 |             0.917 |           109.091 |
| AK-94 (ak94)                             | bomber         |   0.217 |    184.615 |             1.417 |           141.176 |
| AK-94 (ak94)                             | broodMother    |   0.417 |    192.000 |             2.417 |           165.517 |
| AK-94 (ak94)                             | caller         |   0.217 |    184.615 |             1.417 |           141.176 |
| AK-94 (ak94)                             | carapace       |   0.617 |    194.595 |             4.817 |           124.567 |
| AK-94 (ak94)                             | chainer        |   0.317 |    195.789 |             1.917 |           161.739 |
| AK-94 (ak94)                             | chimera        |   1.117 |    197.015 |             8.717 |           126.195 |
| AK-94 (ak94)                             | colossus       |   0.417 |    216.000 |             2.417 |           186.207 |
| AK-94 (ak94)                             | crawler        |   0.017 |   1080.000 |             0.417 |           216.000 |
| AK-94 (ak94)                             | crusher        |   0.417 |    204.000 |             2.417 |           175.862 |
| AK-94 (ak94)                             | drone          |   0.017 |   1080.000 |             0.417 |           216.000 |
| AK-94 (ak94)                             | engineer       |   0.217 |    253.846 |             1.417 |           194.118 |
| AK-94 (ak94)                             | engineerTurret |   0.217 |    184.615 |             1.417 |           141.176 |
| AK-94 (ak94)                             | executor       |   1.117 |    197.015 |             8.717 |           126.195 |
| AK-94 (ak94)                             | flamer         |   0.317 |    189.474 |             1.917 |           156.522 |
| AK-94 (ak94)                             | grenadier      |   0.217 |    253.846 |             1.417 |           194.118 |
| AK-94 (ak94)                             | gunner         |   0.217 |    207.692 |             1.417 |           158.824 |
| AK-94 (ak94)                             | hacker         |   0.117 |    205.714 |             0.917 |           130.909 |
| AK-94 (ak94)                             | heavyGunner    |   0.417 |    192.000 |             2.417 |           165.517 |
| AK-94 (ak94)                             | helixGuard     |   0.317 |    205.263 |             1.917 |           169.565 |
| AK-94 (ak94)                             | helixMedic     |   0.117 |    274.286 |             0.917 |           174.545 |
| AK-94 (ak94)                             | hunter         |   0.217 |    221.538 |             1.417 |           169.412 |
| AK-94 (ak94)                             | illusionist    |   0.217 |    253.846 |             1.417 |           194.118 |
| AK-94 (ak94)                             | jammer         |   0.217 |    253.846 |             1.417 |           194.118 |
| AK-94 (ak94)                             | laserTurret    |   0.417 |    192.000 |             2.417 |           165.517 |
| AK-94 (ak94)                             | leaper         |   0.217 |    203.077 |             1.417 |           155.294 |
| AK-94 (ak94)                             | minelayer      |   0.217 |    193.846 |             1.417 |           148.235 |
| AK-94 (ak94)                             | monk           |   0.217 |    212.308 |             1.417 |           162.353 |
| AK-94 (ak94)                             | mortarman      |   0.217 |    230.769 |             1.417 |           176.471 |
| AK-94 (ak94)                             | netter         |   0.217 |    221.538 |             1.417 |           169.412 |
| AK-94 (ak94)                             | pistolero      |   0.117 |    257.143 |             0.917 |           163.636 |
| AK-94 (ak94)                             | poisoner       |   0.117 |    274.286 |             0.917 |           174.545 |
| AK-94 (ak94)                             | ram            |   0.517 |    193.548 |             2.917 |           171.429 |
| AK-94 (ak94)                             | rocketeer      |   0.317 |    221.053 |             1.917 |           182.609 |
| AK-94 (ak94)                             | rozstrojony    |   0.217 |    207.692 |             1.417 |           158.824 |
| AK-94 (ak94)                             | sentinelMech   |   1.117 |    201.493 |             8.717 |           129.063 |
| AK-94 (ak94)                             | shade          |   0.217 |    230.769 |             1.417 |           176.471 |
| AK-94 (ak94)                             | shieldDrone    |   0.117 |    257.143 |             0.917 |           163.636 |
| AK-94 (ak94)                             | shielder       |   0.417 |    216.000 |             2.417 |           186.207 |
| AK-94 (ak94)                             | shotgunner     |   0.217 |    240.000 |             1.417 |           183.529 |
| AK-94 (ak94)                             | signaler       |   0.217 |    184.615 |             1.417 |           141.176 |
| AK-94 (ak94)                             | sniper         |   0.117 |    300.000 |             0.917 |           190.909 |
| AK-94 (ak94)                             | spider         |   0.217 |    253.846 |             1.417 |           194.118 |
| AK-94 (ak94)                             | spotter        |   0.117 |    325.714 |             0.917 |           207.273 |
| AK-94 (ak94)                             | swarmNest      |   0.217 |    193.846 |             1.417 |           148.235 |
| AK-94 (ak94)                             | tunnelRat      |   0.117 |    222.857 |             0.917 |           141.818 |
| AK-94 (ak94)                             | turret         |   0.317 |    221.053 |             1.917 |           182.609 |
| AK-94 (ak94)                             | warden         |   0.217 |    207.692 |             1.417 |           158.824 |
| AR-19 (ar19)                             | absorber       |   0.350 |    182.857 |             2.017 |           158.678 |
| AR-19 (ar19)                             | assaulter      |   0.267 |    225.000 |             1.600 |           187.500 |
| AR-19 (ar19)                             | bastion        |   0.350 |    200.000 |             2.017 |           173.554 |
| AR-19 (ar19)                             | bladeDancer    |   0.183 |    229.091 |             1.183 |           177.465 |
| AR-19 (ar19)                             | blinker        |   0.183 |    229.091 |             1.183 |           177.465 |
| AR-19 (ar19)                             | bombDrone      |   0.100 |    200.000 |             0.767 |           130.435 |
| AR-19 (ar19)                             | bomber         |   0.183 |    218.182 |             1.183 |           169.014 |
| AR-19 (ar19)                             | broodMother    |   0.433 |    184.615 |             2.433 |           164.384 |
| AR-19 (ar19)                             | caller         |   0.183 |    218.182 |             1.183 |           169.014 |
| AR-19 (ar19)                             | carapace       |   0.600 |    200.000 |             3.267 |           183.673 |
| AR-19 (ar19)                             | chainer        |   0.350 |    177.143 |             2.017 |           153.719 |
| AR-19 (ar19)                             | chimera        |   1.183 |    185.915 |             9.017 |           121.996 |
| AR-19 (ar19)                             | colossus       |   0.433 |    207.692 |             2.433 |           184.932 |
| AR-19 (ar19)                             | crawler        |   0.100 |    180.000 |             0.767 |           117.391 |
| AR-19 (ar19)                             | crusher        |   0.433 |    196.154 |             2.433 |           174.658 |
| AR-19 (ar19)                             | drone          |   0.100 |    180.000 |             0.767 |           117.391 |
| AR-19 (ar19)                             | engineer       |   0.267 |    206.250 |             1.600 |           171.875 |
| AR-19 (ar19)                             | engineerTurret |   0.183 |    218.182 |             1.183 |           169.014 |
| AR-19 (ar19)                             | executor       |   1.183 |    185.915 |             9.017 |           121.996 |
| AR-19 (ar19)                             | flamer         |   0.267 |    225.000 |             1.600 |           187.500 |
| AR-19 (ar19)                             | grenadier      |   0.267 |    206.250 |             1.600 |           171.875 |
| AR-19 (ar19)                             | gunner         |   0.183 |    245.455 |             1.183 |           190.141 |
| AR-19 (ar19)                             | hacker         |   0.100 |    240.000 |             0.767 |           156.522 |
| AR-19 (ar19)                             | heavyGunner    |   0.433 |    184.615 |             2.433 |           164.384 |
| AR-19 (ar19)                             | helixGuard     |   0.350 |    185.714 |             2.017 |           161.157 |
| AR-19 (ar19)                             | helixMedic     |   0.183 |    174.545 |             1.183 |           135.211 |
| AR-19 (ar19)                             | hunter         |   0.267 |    180.000 |             1.600 |           150.000 |
| AR-19 (ar19)                             | illusionist    |   0.267 |    206.250 |             1.600 |           171.875 |
| AR-19 (ar19)                             | jammer         |   0.267 |    206.250 |             1.600 |           171.875 |
| AR-19 (ar19)                             | laserTurret    |   0.433 |    184.615 |             2.433 |           164.384 |
| AR-19 (ar19)                             | leaper         |   0.183 |    240.000 |             1.183 |           185.915 |
| AR-19 (ar19)                             | minelayer      |   0.183 |    229.091 |             1.183 |           177.465 |
| AR-19 (ar19)                             | monk           |   0.267 |    172.500 |             1.600 |           143.750 |
| AR-19 (ar19)                             | mortarman      |   0.267 |    187.500 |             1.600 |           156.250 |
| AR-19 (ar19)                             | netter         |   0.267 |    180.000 |             1.600 |           150.000 |
| AR-19 (ar19)                             | pistolero      |   0.100 |    300.000 |             0.767 |           195.652 |
| AR-19 (ar19)                             | poisoner       |   0.183 |    174.545 |             1.183 |           135.211 |
| AR-19 (ar19)                             | ram            |   0.517 |    193.548 |             2.850 |           175.439 |
| AR-19 (ar19)                             | rocketeer      |   0.350 |    200.000 |             2.017 |           173.554 |
| AR-19 (ar19)                             | rozstrojony    |   0.183 |    245.455 |             1.183 |           190.141 |
| AR-19 (ar19)                             | sentinelMech   |   1.183 |    190.141 |             9.017 |           124.769 |
| AR-19 (ar19)                             | shade          |   0.267 |    187.500 |             1.600 |           156.250 |
| AR-19 (ar19)                             | shieldDrone    |   0.100 |    300.000 |             0.767 |           195.652 |
| AR-19 (ar19)                             | shielder       |   0.433 |    207.692 |             2.433 |           184.932 |
| AR-19 (ar19)                             | shotgunner     |   0.267 |    195.000 |             1.600 |           162.500 |
| AR-19 (ar19)                             | signaler       |   0.183 |    218.182 |             1.183 |           169.014 |
| AR-19 (ar19)                             | sniper         |   0.183 |    190.909 |             1.183 |           147.887 |
| AR-19 (ar19)                             | spider         |   0.267 |    206.250 |             1.600 |           171.875 |
| AR-19 (ar19)                             | spotter        |   0.183 |    207.273 |             1.183 |           160.563 |
| AR-19 (ar19)                             | swarmNest      |   0.183 |    229.091 |             1.183 |           177.465 |
| AR-19 (ar19)                             | tunnelRat      |   0.100 |    260.000 |             0.767 |           169.565 |
| AR-19 (ar19)                             | turret         |   0.350 |    200.000 |             2.017 |           173.554 |
| AR-19 (ar19)                             | warden         |   0.183 |    245.455 |             1.183 |           190.141 |
| Łukomiot (arcCaster)                     | absorber       |   0.517 |    123.871 |            11.017 |            29.047 |
| Łukomiot (arcCaster)                     | assaulter      |   0.517 |    116.129 |            11.017 |            27.231 |
| Łukomiot (arcCaster)                     | bastion        |   0.517 |    135.484 |            11.017 |            31.770 |
| Łukomiot (arcCaster)                     | bladeDancer    |   0.267 |    157.500 |             6.017 |            34.903 |
| Łukomiot (arcCaster)                     | blinker        |   0.267 |    157.500 |             6.017 |            34.903 |
| Łukomiot (arcCaster)                     | bombDrone      |   0.017 |   1200.000 |             2.267 |            44.118 |
| Łukomiot (arcCaster)                     | bomber         |   0.267 |    150.000 |             6.017 |            33.241 |
| Łukomiot (arcCaster)                     | broodMother    |   0.767 |    104.348 |            14.767 |            27.088 |
| Łukomiot (arcCaster)                     | caller         |   0.267 |    150.000 |             6.017 |            33.241 |
| Łukomiot (arcCaster)                     | carapace       |   2.267 |     52.941 |            19.767 |            30.354 |
| Łukomiot (arcCaster)                     | chainer        |   0.517 |    120.000 |            11.017 |            28.139 |
| Łukomiot (arcCaster)                     | chimera        |   5.767 |     38.150 |            37.267 |            29.517 |
| Łukomiot (arcCaster)                     | colossus       |   0.767 |    117.391 |            14.767 |            30.474 |
| Łukomiot (arcCaster)                     | crawler        |   0.017 |   1080.000 |             2.267 |            39.706 |
| Łukomiot (arcCaster)                     | crusher        |   0.767 |    110.870 |            14.767 |            28.781 |
| Łukomiot (arcCaster)                     | drone          |   0.017 |   1080.000 |             2.267 |            39.706 |
| Łukomiot (arcCaster)                     | engineer       |   0.517 |    106.452 |            11.017 |            24.962 |
| Łukomiot (arcCaster)                     | engineerTurret |   0.267 |    150.000 |             6.017 |            33.241 |
| Łukomiot (arcCaster)                     | executor       |   5.767 |     38.150 |            37.267 |            29.517 |
| Łukomiot (arcCaster)                     | flamer         |   0.517 |    116.129 |            11.017 |            27.231 |
| Łukomiot (arcCaster)                     | grenadier      |   0.517 |    106.452 |            11.017 |            24.962 |
| Łukomiot (arcCaster)                     | gunner         |   0.267 |    168.750 |             6.017 |            37.396 |
| Łukomiot (arcCaster)                     | hacker         |   0.017 |   1440.000 |             2.267 |            52.941 |
| Łukomiot (arcCaster)                     | heavyGunner    |   0.767 |    104.348 |            14.767 |            27.088 |
| Łukomiot (arcCaster)                     | helixGuard     |   0.517 |    125.806 |            11.017 |            29.501 |
| Łukomiot (arcCaster)                     | helixMedic     |   0.267 |    120.000 |             6.017 |            26.593 |
| Łukomiot (arcCaster)                     | hunter         |   0.267 |    180.000 |             6.017 |            39.889 |
| Łukomiot (arcCaster)                     | illusionist    |   0.517 |    106.452 |            11.017 |            24.962 |
| Łukomiot (arcCaster)                     | jammer         |   0.517 |    106.452 |            11.017 |            24.962 |
| Łukomiot (arcCaster)                     | laserTurret    |   0.767 |    104.348 |            14.767 |            27.088 |
| Łukomiot (arcCaster)                     | leaper         |   0.267 |    165.000 |             6.017 |            36.565 |
| Łukomiot (arcCaster)                     | minelayer      |   0.267 |    157.500 |             6.017 |            34.903 |
| Łukomiot (arcCaster)                     | monk           |   0.267 |    172.500 |             6.017 |            38.227 |
| Łukomiot (arcCaster)                     | mortarman      |   0.267 |    187.500 |             6.017 |            41.551 |
| Łukomiot (arcCaster)                     | netter         |   0.267 |    180.000 |             6.017 |            39.889 |
| Łukomiot (arcCaster)                     | pistolero      |   0.267 |    112.500 |             6.017 |            24.931 |
| Łukomiot (arcCaster)                     | poisoner       |   0.267 |    120.000 |             6.017 |            26.593 |
| Łukomiot (arcCaster)                     | ram            |   0.767 |    130.435 |            14.767 |            33.860 |
| Łukomiot (arcCaster)                     | rocketeer      |   0.517 |    135.484 |            11.017 |            31.770 |
| Łukomiot (arcCaster)                     | rozstrojony    |   0.267 |    168.750 |             6.017 |            37.396 |
| Łukomiot (arcCaster)                     | sentinelMech   |   5.767 |     39.017 |            37.267 |            30.188 |
| Łukomiot (arcCaster)                     | shade          |   0.267 |    187.500 |             6.017 |            41.551 |
| Łukomiot (arcCaster)                     | shieldDrone    |   0.267 |    112.500 |             6.017 |            24.931 |
| Łukomiot (arcCaster)                     | shielder       |   0.767 |    117.391 |            14.767 |            30.474 |
| Łukomiot (arcCaster)                     | shotgunner     |   0.517 |    100.645 |            11.017 |            23.601 |
| Łukomiot (arcCaster)                     | signaler       |   0.267 |    150.000 |             6.017 |            33.241 |
| Łukomiot (arcCaster)                     | sniper         |   0.267 |    131.250 |             6.017 |            29.086 |
| Łukomiot (arcCaster)                     | spider         |   0.517 |    106.452 |            11.017 |            24.962 |
| Łukomiot (arcCaster)                     | spotter        |   0.267 |    142.500 |             6.017 |            31.579 |
| Łukomiot (arcCaster)                     | swarmNest      |   0.267 |    157.500 |             6.017 |            34.903 |
| Łukomiot (arcCaster)                     | tunnelRat      |   0.267 |     97.500 |             6.017 |            21.607 |
| Łukomiot (arcCaster)                     | turret         |   0.517 |    135.484 |            11.017 |            31.770 |
| Łukomiot (arcCaster)                     | warden         |   0.267 |    168.750 |             6.017 |            37.396 |
| AUG-A9 (augA9)                           | absorber       |   0.350 |    182.857 |             2.017 |           158.678 |
| AUG-A9 (augA9)                           | assaulter      |   0.267 |    225.000 |             1.600 |           187.500 |
| AUG-A9 (augA9)                           | bastion        |   0.350 |    200.000 |             2.017 |           173.554 |
| AUG-A9 (augA9)                           | bladeDancer    |   0.183 |    229.091 |             1.183 |           177.465 |
| AUG-A9 (augA9)                           | blinker        |   0.183 |    229.091 |             1.183 |           177.465 |
| AUG-A9 (augA9)                           | bombDrone      |   0.100 |    200.000 |             0.767 |           130.435 |
| AUG-A9 (augA9)                           | bomber         |   0.183 |    218.182 |             1.183 |           169.014 |
| AUG-A9 (augA9)                           | broodMother    |   0.433 |    184.615 |             2.433 |           164.384 |
| AUG-A9 (augA9)                           | caller         |   0.183 |    218.182 |             1.183 |           169.014 |
| AUG-A9 (augA9)                           | carapace       |   0.600 |    200.000 |             3.267 |           183.673 |
| AUG-A9 (augA9)                           | chainer        |   0.350 |    177.143 |             2.017 |           153.719 |
| AUG-A9 (augA9)                           | chimera        |   1.183 |    185.915 |             9.017 |           121.996 |
| AUG-A9 (augA9)                           | colossus       |   0.433 |    207.692 |             2.433 |           184.932 |
| AUG-A9 (augA9)                           | crawler        |   0.100 |    180.000 |             0.767 |           117.391 |
| AUG-A9 (augA9)                           | crusher        |   0.433 |    196.154 |             2.433 |           174.658 |
| AUG-A9 (augA9)                           | drone          |   0.100 |    180.000 |             0.767 |           117.391 |
| AUG-A9 (augA9)                           | engineer       |   0.267 |    206.250 |             1.600 |           171.875 |
| AUG-A9 (augA9)                           | engineerTurret |   0.183 |    218.182 |             1.183 |           169.014 |
| AUG-A9 (augA9)                           | executor       |   1.183 |    185.915 |             9.017 |           121.996 |
| AUG-A9 (augA9)                           | flamer         |   0.267 |    225.000 |             1.600 |           187.500 |
| AUG-A9 (augA9)                           | grenadier      |   0.267 |    206.250 |             1.600 |           171.875 |
| AUG-A9 (augA9)                           | gunner         |   0.183 |    245.455 |             1.183 |           190.141 |
| AUG-A9 (augA9)                           | hacker         |   0.100 |    240.000 |             0.767 |           156.522 |
| AUG-A9 (augA9)                           | heavyGunner    |   0.433 |    184.615 |             2.433 |           164.384 |
| AUG-A9 (augA9)                           | helixGuard     |   0.350 |    185.714 |             2.017 |           161.157 |
| AUG-A9 (augA9)                           | helixMedic     |   0.183 |    174.545 |             1.183 |           135.211 |
| AUG-A9 (augA9)                           | hunter         |   0.267 |    180.000 |             1.600 |           150.000 |
| AUG-A9 (augA9)                           | illusionist    |   0.267 |    206.250 |             1.600 |           171.875 |
| AUG-A9 (augA9)                           | jammer         |   0.267 |    206.250 |             1.600 |           171.875 |
| AUG-A9 (augA9)                           | laserTurret    |   0.433 |    184.615 |             2.433 |           164.384 |
| AUG-A9 (augA9)                           | leaper         |   0.183 |    240.000 |             1.183 |           185.915 |
| AUG-A9 (augA9)                           | minelayer      |   0.183 |    229.091 |             1.183 |           177.465 |
| AUG-A9 (augA9)                           | monk           |   0.267 |    172.500 |             1.600 |           143.750 |
| AUG-A9 (augA9)                           | mortarman      |   0.267 |    187.500 |             1.600 |           156.250 |
| AUG-A9 (augA9)                           | netter         |   0.267 |    180.000 |             1.600 |           150.000 |
| AUG-A9 (augA9)                           | pistolero      |   0.100 |    300.000 |             0.767 |           195.652 |
| AUG-A9 (augA9)                           | poisoner       |   0.183 |    174.545 |             1.183 |           135.211 |
| AUG-A9 (augA9)                           | ram            |   0.517 |    193.548 |             2.850 |           175.439 |
| AUG-A9 (augA9)                           | rocketeer      |   0.350 |    200.000 |             2.017 |           173.554 |
| AUG-A9 (augA9)                           | rozstrojony    |   0.183 |    245.455 |             1.183 |           190.141 |
| AUG-A9 (augA9)                           | sentinelMech   |   1.183 |    190.141 |             9.017 |           124.769 |
| AUG-A9 (augA9)                           | shade          |   0.267 |    187.500 |             1.600 |           156.250 |
| AUG-A9 (augA9)                           | shieldDrone    |   0.100 |    300.000 |             0.767 |           195.652 |
| AUG-A9 (augA9)                           | shielder       |   0.433 |    207.692 |             2.433 |           184.932 |
| AUG-A9 (augA9)                           | shotgunner     |   0.267 |    195.000 |             1.600 |           162.500 |
| AUG-A9 (augA9)                           | signaler       |   0.183 |    218.182 |             1.183 |           169.014 |
| AUG-A9 (augA9)                           | sniper         |   0.183 |    190.909 |             1.183 |           147.887 |
| AUG-A9 (augA9)                           | spider         |   0.267 |    206.250 |             1.600 |           171.875 |
| AUG-A9 (augA9)                           | spotter        |   0.183 |    207.273 |             1.183 |           160.563 |
| AUG-A9 (augA9)                           | swarmNest      |   0.183 |    229.091 |             1.183 |           177.465 |
| AUG-A9 (augA9)                           | tunnelRat      |   0.100 |    260.000 |             0.767 |           169.565 |
| AUG-A9 (augA9)                           | turret         |   0.350 |    200.000 |             2.017 |           173.554 |
| AUG-A9 (augA9)                           | warden         |   0.183 |    245.455 |             1.183 |           190.141 |
| Laser ciągły (beam)                      | absorber       |   3.133 |     20.426 |            21.933 |            14.590 |
| Laser ciągły (beam)                      | assaulter      |   1.500 |     40.000 |            19.883 |            15.088 |
| Laser ciągły (beam)                      | bastion        |   3.333 |     21.000 |            24.483 |            14.295 |
| Laser ciągły (beam)                      | bladeDancer    |   1.100 |     38.182 |            13.233 |            15.869 |
| Laser ciągły (beam)                      | blinker        |   1.100 |     38.182 |            13.233 |            15.869 |
| Laser ciągły (beam)                      | bombDrone      |   0.500 |     40.000 |             5.583 |            17.910 |
| Laser ciągły (beam)                      | bomber         |   1.000 |     40.000 |            12.733 |            15.707 |
| Laser ciągły (beam)                      | broodMother    |   3.533 |     22.642 |            27.033 |            14.797 |
| Laser ciągły (beam)                      | caller         |   1.000 |     40.000 |            12.733 |            15.707 |
| Laser ciągły (beam)                      | carapace       |   6.083 |     19.726 |            41.333 |            14.516 |
| Laser ciągły (beam)                      | chainer        |   3.133 |     19.787 |            21.933 |            14.134 |
| Laser ciągły (beam)                      | chimera        |  13.233 |     16.625 |            78.633 |            13.989 |
| Laser ciągły (beam)                      | colossus       |   3.833 |     23.478 |            31.633 |            14.226 |
| Laser ciągły (beam)                      | crawler        |   0.500 |     36.000 |             5.583 |            16.119 |
| Laser ciągły (beam)                      | crusher        |   3.733 |     22.768 |            29.583 |            14.366 |
| Laser ciągły (beam)                      | drone          |   0.500 |     36.000 |             5.583 |            16.119 |
| Laser ciągły (beam)                      | engineer       |   1.400 |     39.286 |            17.833 |            15.421 |
| Laser ciągły (beam)                      | engineerTurret |   1.000 |     40.000 |            12.733 |            15.707 |
| Laser ciągły (beam)                      | executor       |  13.233 |     16.625 |            78.633 |            13.989 |
| Laser ciągły (beam)                      | flamer         |   1.500 |     40.000 |            19.883 |            15.088 |
| Laser ciągły (beam)                      | grenadier      |   1.400 |     39.286 |            17.833 |            15.421 |
| Laser ciągły (beam)                      | gunner         |   1.200 |     37.500 |            15.283 |            14.722 |
| Laser ciągły (beam)                      | hacker         |   0.600 |     40.000 |             6.083 |            19.726 |
| Laser ciągły (beam)                      | heavyGunner    |   3.533 |     22.642 |            27.033 |            14.797 |
| Laser ciągły (beam)                      | helixGuard     |   3.233 |     20.103 |            22.433 |            14.487 |
| Laser ciągły (beam)                      | helixMedic     |   0.800 |     40.000 |            10.183 |            15.712 |
| Laser ciągły (beam)                      | hunter         |   1.200 |     40.000 |            15.283 |            15.703 |
| Laser ciągły (beam)                      | illusionist    |   1.400 |     39.286 |            17.833 |            15.421 |
| Laser ciągły (beam)                      | jammer         |   1.400 |     39.286 |            17.833 |            15.421 |
| Laser ciągły (beam)                      | laserTurret    |   3.533 |     22.642 |            27.033 |            14.797 |
| Laser ciągły (beam)                      | leaper         |   1.100 |     40.000 |            13.233 |            16.625 |
| Laser ciągły (beam)                      | minelayer      |   1.100 |     38.182 |            13.233 |            15.869 |
| Laser ciągły (beam)                      | monk           |   1.200 |     38.333 |            15.283 |            15.049 |
| Laser ciągły (beam)                      | mortarman      |   1.300 |     38.462 |            17.333 |            14.423 |
| Laser ciągły (beam)                      | netter         |   1.200 |     40.000 |            15.283 |            15.703 |
| Laser ciągły (beam)                      | pistolero      |   0.800 |     37.500 |            10.183 |            14.730 |
| Laser ciągły (beam)                      | poisoner       |   0.800 |     40.000 |            10.183 |            15.712 |
| Laser ciągły (beam)                      | ram            |   5.583 |     17.910 |            34.183 |            14.627 |
| Laser ciągły (beam)                      | rocketeer      |   3.333 |     21.000 |            24.483 |            14.295 |
| Laser ciągły (beam)                      | rozstrojony    |   1.200 |     37.500 |            15.283 |            14.722 |
| Laser ciągły (beam)                      | sentinelMech   |  14.983 |     15.017 |            81.183 |            13.858 |
| Laser ciągły (beam)                      | shade          |   1.300 |     38.462 |            17.333 |            14.423 |
| Laser ciągły (beam)                      | shieldDrone    |   0.800 |     37.500 |            10.183 |            14.730 |
| Laser ciągły (beam)                      | shielder       |   3.833 |     23.478 |            31.633 |            14.226 |
| Laser ciągły (beam)                      | shotgunner     |   1.300 |     40.000 |            17.333 |            15.000 |
| Laser ciągły (beam)                      | signaler       |   1.000 |     40.000 |            12.733 |            15.707 |
| Laser ciągły (beam)                      | sniper         |   0.900 |     38.889 |            10.683 |            16.381 |
| Laser ciągły (beam)                      | spider         |   1.400 |     39.286 |            17.833 |            15.421 |
| Laser ciągły (beam)                      | spotter        |   1.000 |     38.000 |            12.733 |            14.921 |
| Laser ciągły (beam)                      | swarmNest      |   1.100 |     38.182 |            13.233 |            15.869 |
| Laser ciągły (beam)                      | tunnelRat      |   0.700 |     37.143 |             8.133 |            15.984 |
| Laser ciągły (beam)                      | turret         |   3.333 |     21.000 |            24.483 |            14.295 |
| Laser ciągły (beam)                      | warden         |   1.200 |     37.500 |            15.283 |            14.722 |
| Blaster (blaster)                        | absorber       |   0.350 |    182.857 |             3.683 |            86.878 |
| Blaster (blaster)                        | assaulter      |   0.350 |    171.429 |             3.683 |            81.448 |
| Blaster (blaster)                        | bastion        |   0.350 |    200.000 |             3.683 |            95.023 |
| Blaster (blaster)                        | bladeDancer    |   0.183 |    229.091 |             1.517 |           138.462 |
| Blaster (blaster)                        | blinker        |   0.183 |    229.091 |             1.517 |           138.462 |
| Blaster (blaster)                        | bombDrone      |   0.017 |   1200.000 |             0.683 |           146.341 |
| Blaster (blaster)                        | bomber         |   0.183 |    218.182 |             1.517 |           131.868 |
| Blaster (blaster)                        | broodMother    |   0.350 |    228.571 |             3.683 |           108.597 |
| Blaster (blaster)                        | caller         |   0.183 |    218.182 |             1.517 |           131.868 |
| Blaster (blaster)                        | carapace       |   0.683 |    175.610 |             6.683 |            89.776 |
| Blaster (blaster)                        | chainer        |   0.350 |    177.143 |             3.683 |            84.163 |
| Blaster (blaster)                        | chimera        |   1.183 |    185.915 |            11.850 |            92.827 |
| Blaster (blaster)                        | colossus       |   0.517 |    174.194 |             5.850 |            76.923 |
| Blaster (blaster)                        | crawler        |   0.017 |   1080.000 |             0.683 |           131.707 |
| Blaster (blaster)                        | crusher        |   0.517 |    164.516 |             5.850 |            72.650 |
| Blaster (blaster)                        | drone          |   0.017 |   1080.000 |             0.683 |           131.707 |
| Blaster (blaster)                        | engineer       |   0.183 |    300.000 |             1.517 |           181.319 |
| Blaster (blaster)                        | engineerTurret |   0.183 |    218.182 |             1.517 |           131.868 |
| Blaster (blaster)                        | executor       |   1.183 |    185.915 |            11.850 |            92.827 |
| Blaster (blaster)                        | flamer         |   0.350 |    171.429 |             3.683 |            81.448 |
| Blaster (blaster)                        | grenadier      |   0.183 |    300.000 |             1.517 |           181.319 |
| Blaster (blaster)                        | gunner         |   0.183 |    245.455 |             1.517 |           148.352 |
| Blaster (blaster)                        | hacker         |   0.017 |   1440.000 |             0.683 |           175.610 |
| Blaster (blaster)                        | heavyGunner    |   0.350 |    228.571 |             3.683 |           108.597 |
| Blaster (blaster)                        | helixGuard     |   0.350 |    185.714 |             3.683 |            88.235 |
| Blaster (blaster)                        | helixMedic     |   0.183 |    174.545 |             1.517 |           105.495 |
| Blaster (blaster)                        | hunter         |   0.183 |    261.818 |             1.517 |           158.242 |
| Blaster (blaster)                        | illusionist    |   0.183 |    300.000 |             1.517 |           181.319 |
| Blaster (blaster)                        | jammer         |   0.183 |    300.000 |             1.517 |           181.319 |
| Blaster (blaster)                        | laserTurret    |   0.350 |    228.571 |             3.683 |           108.597 |
| Blaster (blaster)                        | leaper         |   0.183 |    240.000 |             1.517 |           145.055 |
| Blaster (blaster)                        | minelayer      |   0.183 |    229.091 |             1.517 |           138.462 |
| Blaster (blaster)                        | monk           |   0.183 |    250.909 |             1.517 |           151.648 |
| Blaster (blaster)                        | mortarman      |   0.183 |    272.727 |             1.517 |           164.835 |
| Blaster (blaster)                        | netter         |   0.183 |    261.818 |             1.517 |           158.242 |
| Blaster (blaster)                        | pistolero      |   0.183 |    163.636 |             1.517 |            98.901 |
| Blaster (blaster)                        | poisoner       |   0.183 |    174.545 |             1.517 |           105.495 |
| Blaster (blaster)                        | ram            |   0.517 |    193.548 |             5.850 |            85.470 |
| Blaster (blaster)                        | rocketeer      |   0.350 |    200.000 |             3.683 |            95.023 |
| Blaster (blaster)                        | rozstrojony    |   0.183 |    245.455 |             1.517 |           148.352 |
| Blaster (blaster)                        | sentinelMech   |   1.350 |    166.667 |            14.017 |            80.262 |
| Blaster (blaster)                        | shade          |   0.183 |    272.727 |             1.517 |           164.835 |
| Blaster (blaster)                        | shieldDrone    |   0.183 |    163.636 |             1.517 |            98.901 |
| Blaster (blaster)                        | shielder       |   0.517 |    174.194 |             5.850 |            76.923 |
| Blaster (blaster)                        | shotgunner     |   0.183 |    283.636 |             1.517 |           171.429 |
| Blaster (blaster)                        | signaler       |   0.183 |    218.182 |             1.517 |           131.868 |
| Blaster (blaster)                        | sniper         |   0.183 |    190.909 |             1.517 |           115.385 |
| Blaster (blaster)                        | spider         |   0.183 |    300.000 |             1.517 |           181.319 |
| Blaster (blaster)                        | spotter        |   0.183 |    207.273 |             1.517 |           125.275 |
| Blaster (blaster)                        | swarmNest      |   0.183 |    229.091 |             1.517 |           138.462 |
| Blaster (blaster)                        | tunnelRat      |   0.017 |   1560.000 |             0.683 |           190.244 |
| Blaster (blaster)                        | turret         |   0.350 |    200.000 |             3.683 |            95.023 |
| Blaster (blaster)                        | warden         |   0.183 |    245.455 |             1.517 |           148.352 |
| Granatnik kasetowy (clusterLauncher)     | absorber       |   0.500 |    128.000 |             5.033 |            63.576 |
| Granatnik kasetowy (clusterLauncher)     | assaulter      |   0.500 |    120.000 |             5.033 |            59.603 |
| Granatnik kasetowy (clusterLauncher)     | bastion        |   0.517 |    135.484 |             5.650 |            61.947 |
| Granatnik kasetowy (clusterLauncher)     | bladeDancer    |   0.017 |   2520.000 |             5.017 |            41.860 |
| Granatnik kasetowy (clusterLauncher)     | blinker        |   0.017 |   2520.000 |             5.017 |            41.860 |
| Granatnik kasetowy (clusterLauncher)     | bombDrone      |   0.017 |   1200.000 |             1.767 |            56.604 |
| Granatnik kasetowy (clusterLauncher)     | bomber         |   0.017 |   2400.000 |             3.783 |            52.863 |
| Granatnik kasetowy (clusterLauncher)     | broodMother    |   0.517 |    154.839 |             6.767 |            59.113 |
| Granatnik kasetowy (clusterLauncher)     | caller         |   0.017 |   2400.000 |             3.783 |            52.863 |
| Granatnik kasetowy (clusterLauncher)     | carapace       |   1.267 |     94.737 |            10.033 |            59.801 |
| Granatnik kasetowy (clusterLauncher)     | chainer        |   0.500 |    124.000 |             5.033 |            61.589 |
| Granatnik kasetowy (clusterLauncher)     | chimera        |   2.867 |     76.744 |            17.550 |            62.678 |
| Granatnik kasetowy (clusterLauncher)     | colossus       |   1.267 |     71.053 |             8.000 |            56.250 |
| Granatnik kasetowy (clusterLauncher)     | crawler        |   0.017 |   1080.000 |             1.767 |            50.943 |
| Granatnik kasetowy (clusterLauncher)     | crusher        |   0.517 |    164.516 |             6.767 |            62.808 |
| Granatnik kasetowy (clusterLauncher)     | drone          |   0.017 |   1080.000 |             1.767 |            50.943 |
| Granatnik kasetowy (clusterLauncher)     | engineer       |   0.400 |    137.500 |             5.033 |            54.636 |
| Granatnik kasetowy (clusterLauncher)     | engineerTurret |   0.017 |   2400.000 |             3.783 |            52.863 |
| Granatnik kasetowy (clusterLauncher)     | executor       |   2.867 |     76.744 |            17.550 |            62.678 |
| Granatnik kasetowy (clusterLauncher)     | flamer         |   0.500 |    120.000 |             5.033 |            59.603 |
| Granatnik kasetowy (clusterLauncher)     | grenadier      |   0.400 |    137.500 |             5.033 |            54.636 |
| Granatnik kasetowy (clusterLauncher)     | gunner         |   0.017 |   2700.000 |             5.017 |            44.850 |
| Granatnik kasetowy (clusterLauncher)     | hacker         |   0.017 |   1440.000 |             2.550 |            47.059 |
| Granatnik kasetowy (clusterLauncher)     | heavyGunner    |   0.517 |    154.839 |             6.767 |            59.113 |
| Granatnik kasetowy (clusterLauncher)     | helixGuard     |   0.500 |    130.000 |             5.033 |            64.570 |
| Granatnik kasetowy (clusterLauncher)     | helixMedic     |   0.017 |   1920.000 |             3.783 |            42.291 |
| Granatnik kasetowy (clusterLauncher)     | hunter         |   0.400 |    120.000 |             5.033 |            47.682 |
| Granatnik kasetowy (clusterLauncher)     | illusionist    |   0.400 |    137.500 |             5.033 |            54.636 |
| Granatnik kasetowy (clusterLauncher)     | jammer         |   0.400 |    137.500 |             5.033 |            54.636 |
| Granatnik kasetowy (clusterLauncher)     | laserTurret    |   0.517 |    154.839 |             6.767 |            59.113 |
| Granatnik kasetowy (clusterLauncher)     | leaper         |   0.017 |   2640.000 |             5.017 |            43.854 |
| Granatnik kasetowy (clusterLauncher)     | minelayer      |   0.017 |   2520.000 |             5.017 |            41.860 |
| Granatnik kasetowy (clusterLauncher)     | monk           |   0.400 |    115.000 |             5.033 |            45.695 |
| Granatnik kasetowy (clusterLauncher)     | mortarman      |   0.400 |    125.000 |             5.033 |            49.669 |
| Granatnik kasetowy (clusterLauncher)     | netter         |   0.400 |    120.000 |             5.033 |            47.682 |
| Granatnik kasetowy (clusterLauncher)     | pistolero      |   0.017 |   1800.000 |             2.550 |            58.824 |
| Granatnik kasetowy (clusterLauncher)     | poisoner       |   0.017 |   1920.000 |             3.783 |            42.291 |
| Granatnik kasetowy (clusterLauncher)     | ram            |   1.267 |     78.947 |             8.800 |            56.818 |
| Granatnik kasetowy (clusterLauncher)     | rocketeer      |   0.517 |    135.484 |             5.650 |            61.947 |
| Granatnik kasetowy (clusterLauncher)     | rozstrojony    |   0.017 |   2700.000 |             5.017 |            44.850 |
| Granatnik kasetowy (clusterLauncher)     | sentinelMech   |   2.867 |     78.488 |            17.550 |            64.103 |
| Granatnik kasetowy (clusterLauncher)     | shade          |   0.400 |    125.000 |             5.033 |            49.669 |
| Granatnik kasetowy (clusterLauncher)     | shieldDrone    |   0.017 |   1800.000 |             2.550 |            58.824 |
| Granatnik kasetowy (clusterLauncher)     | shielder       |   1.267 |     71.053 |             8.000 |            56.250 |
| Granatnik kasetowy (clusterLauncher)     | shotgunner     |   0.400 |    130.000 |             5.033 |            51.656 |
| Granatnik kasetowy (clusterLauncher)     | signaler       |   0.017 |   2400.000 |             3.783 |            52.863 |
| Granatnik kasetowy (clusterLauncher)     | sniper         |   0.017 |   2100.000 |             3.783 |            46.256 |
| Granatnik kasetowy (clusterLauncher)     | spider         |   0.400 |    137.500 |             5.033 |            54.636 |
| Granatnik kasetowy (clusterLauncher)     | spotter        |   0.017 |   2280.000 |             3.783 |            50.220 |
| Granatnik kasetowy (clusterLauncher)     | swarmNest      |   0.017 |   2520.000 |             5.017 |            41.860 |
| Granatnik kasetowy (clusterLauncher)     | tunnelRat      |   0.017 |   1560.000 |             2.550 |            50.980 |
| Granatnik kasetowy (clusterLauncher)     | turret         |   0.517 |    135.484 |             5.650 |            61.947 |
| Granatnik kasetowy (clusterLauncher)     | warden         |   0.017 |   2700.000 |             5.017 |            44.850 |
| Kusza magnetyczna (crossbow)             | absorber       |   0.017 |   3840.000 |             4.483 |            71.375 |
| Kusza magnetyczna (crossbow)             | assaulter      |   0.017 |   3600.000 |             4.483 |            66.914 |
| Kusza magnetyczna (crossbow)             | bastion        |   0.017 |   4200.000 |             4.483 |            78.067 |
| Kusza magnetyczna (crossbow)             | bladeDancer    |   0.017 |   2520.000 |             4.483 |            46.840 |
| Kusza magnetyczna (crossbow)             | blinker        |   0.017 |   2520.000 |             4.483 |            46.840 |
| Kusza magnetyczna (crossbow)             | bombDrone      |   0.017 |   1200.000 |             4.483 |            22.305 |
| Kusza magnetyczna (crossbow)             | bomber         |   0.017 |   2400.000 |             4.483 |            44.610 |
| Kusza magnetyczna (crossbow)             | broodMother    |   0.017 |   4800.000 |             4.483 |            89.219 |
| Kusza magnetyczna (crossbow)             | caller         |   0.017 |   2400.000 |             4.483 |            44.610 |
| Kusza magnetyczna (crossbow)             | carapace       |   0.017 |   7200.000 |             4.483 |           133.829 |
| Kusza magnetyczna (crossbow)             | chainer        |   0.017 |   3720.000 |             4.483 |            69.145 |
| Kusza magnetyczna (crossbow)             | chimera        |   0.017 |  13200.000 |             4.483 |           245.353 |
| Kusza magnetyczna (crossbow)             | colossus       |   0.017 |   5400.000 |             4.483 |           100.372 |
| Kusza magnetyczna (crossbow)             | crawler        |   0.017 |   1080.000 |             4.483 |            20.074 |
| Kusza magnetyczna (crossbow)             | crusher        |   0.017 |   5100.000 |             4.483 |            94.796 |
| Kusza magnetyczna (crossbow)             | drone          |   0.017 |   1080.000 |             4.483 |            20.074 |
| Kusza magnetyczna (crossbow)             | engineer       |   0.017 |   3300.000 |             4.483 |            61.338 |
| Kusza magnetyczna (crossbow)             | engineerTurret |   0.017 |   2400.000 |             4.483 |            44.610 |
| Kusza magnetyczna (crossbow)             | executor       |   0.017 |  13200.000 |             4.483 |           245.353 |
| Kusza magnetyczna (crossbow)             | flamer         |   0.017 |   3600.000 |             4.483 |            66.914 |
| Kusza magnetyczna (crossbow)             | grenadier      |   0.017 |   3300.000 |             4.483 |            61.338 |
| Kusza magnetyczna (crossbow)             | gunner         |   0.017 |   2700.000 |             4.483 |            50.186 |
| Kusza magnetyczna (crossbow)             | hacker         |   0.017 |   1440.000 |             4.483 |            26.766 |
| Kusza magnetyczna (crossbow)             | heavyGunner    |   0.017 |   4800.000 |             4.483 |            89.219 |
| Kusza magnetyczna (crossbow)             | helixGuard     |   0.017 |   3900.000 |             4.483 |            72.491 |
| Kusza magnetyczna (crossbow)             | helixMedic     |   0.017 |   1920.000 |             4.483 |            35.688 |
| Kusza magnetyczna (crossbow)             | hunter         |   0.017 |   2880.000 |             4.483 |            53.532 |
| Kusza magnetyczna (crossbow)             | illusionist    |   0.017 |   3300.000 |             4.483 |            61.338 |
| Kusza magnetyczna (crossbow)             | jammer         |   0.017 |   3300.000 |             4.483 |            61.338 |
| Kusza magnetyczna (crossbow)             | laserTurret    |   0.017 |   4800.000 |             4.483 |            89.219 |
| Kusza magnetyczna (crossbow)             | leaper         |   0.017 |   2640.000 |             4.483 |            49.071 |
| Kusza magnetyczna (crossbow)             | minelayer      |   0.017 |   2520.000 |             4.483 |            46.840 |
| Kusza magnetyczna (crossbow)             | monk           |   0.017 |   2760.000 |             4.483 |            51.301 |
| Kusza magnetyczna (crossbow)             | mortarman      |   0.017 |   3000.000 |             4.483 |            55.762 |
| Kusza magnetyczna (crossbow)             | netter         |   0.017 |   2880.000 |             4.483 |            53.532 |
| Kusza magnetyczna (crossbow)             | pistolero      |   0.017 |   1800.000 |             4.483 |            33.457 |
| Kusza magnetyczna (crossbow)             | poisoner       |   0.017 |   1920.000 |             4.483 |            35.688 |
| Kusza magnetyczna (crossbow)             | ram            |   0.017 |   6000.000 |             4.483 |           111.524 |
| Kusza magnetyczna (crossbow)             | rocketeer      |   0.017 |   4200.000 |             4.483 |            78.067 |
| Kusza magnetyczna (crossbow)             | rozstrojony    |   0.017 |   2700.000 |             4.483 |            50.186 |
| Kusza magnetyczna (crossbow)             | sentinelMech   |   0.017 |  13500.000 |             4.483 |           250.929 |
| Kusza magnetyczna (crossbow)             | shade          |   0.017 |   3000.000 |             4.483 |            55.762 |
| Kusza magnetyczna (crossbow)             | shieldDrone    |   0.017 |   1800.000 |             4.483 |            33.457 |
| Kusza magnetyczna (crossbow)             | shielder       |   0.017 |   5400.000 |             4.483 |           100.372 |
| Kusza magnetyczna (crossbow)             | shotgunner     |   0.017 |   3120.000 |             4.483 |            57.993 |
| Kusza magnetyczna (crossbow)             | signaler       |   0.017 |   2400.000 |             4.483 |            44.610 |
| Kusza magnetyczna (crossbow)             | sniper         |   0.017 |   2100.000 |             4.483 |            39.033 |
| Kusza magnetyczna (crossbow)             | spider         |   0.017 |   3300.000 |             4.483 |            61.338 |
| Kusza magnetyczna (crossbow)             | spotter        |   0.017 |   2280.000 |             4.483 |            42.379 |
| Kusza magnetyczna (crossbow)             | swarmNest      |   0.017 |   2520.000 |             4.483 |            46.840 |
| Kusza magnetyczna (crossbow)             | tunnelRat      |   0.017 |   1560.000 |             4.483 |            28.996 |
| Kusza magnetyczna (crossbow)             | turret         |   0.017 |   4200.000 |             4.483 |            78.067 |
| Kusza magnetyczna (crossbow)             | warden         |   0.017 |   2700.000 |             4.483 |            50.186 |
| Granat EMP (emp)                         | absorber       |   6.767 |      9.458 |            42.767 |             7.482 |
| Granat EMP (emp)                         | assaulter      |   5.267 |     11.392 |            35.267 |             8.507 |
| Granat EMP (emp)                         | bastion        |   6.767 |     10.345 |            42.767 |             8.184 |
| Granat EMP (emp)                         | bladeDancer    |   3.767 |     11.150 |            27.767 |             7.563 |
| Granat EMP (emp)                         | blinker        |   3.767 |     11.150 |            27.767 |             7.563 |
| Granat EMP (emp)                         | bombDrone      |   1.267 |     15.789 |            12.767 |             7.833 |
| Granat EMP (emp)                         | bomber         |   3.767 |     10.619 |            27.767 |             7.203 |
| Granat EMP (emp)                         | broodMother    |   8.267 |      9.677 |            50.267 |             7.958 |
| Granat EMP (emp)                         | caller         |   3.767 |     10.619 |            27.767 |             7.203 |
| Granat EMP (emp)                         | carapace       |  12.767 |      9.399 |            72.767 |             8.246 |
| Granat EMP (emp)                         | chainer        |   6.767 |      9.163 |            42.767 |             7.249 |
| Granat EMP (emp)                         | chimera        |  24.767 |      8.883 |                 ∞ |             8.250 |
| Granat EMP (emp)                         | colossus       |   9.767 |      9.215 |            57.767 |             7.790 |
| Granat EMP (emp)                         | crawler        |   1.267 |     14.211 |            12.767 |             7.050 |
| Granat EMP (emp)                         | crusher        |   8.267 |     10.282 |            50.267 |             8.455 |
| Granat EMP (emp)                         | drone          |   1.267 |     14.211 |            12.767 |             7.050 |
| Granat EMP (emp)                         | engineer       |   5.267 |     10.443 |            35.267 |             7.798 |
| Granat EMP (emp)                         | engineerTurret |   3.767 |     10.619 |            27.767 |             7.203 |
| Granat EMP (emp)                         | executor       |  24.767 |      8.883 |                 ∞ |             8.250 |
| Granat EMP (emp)                         | flamer         |   5.267 |     11.392 |            35.267 |             8.507 |
| Granat EMP (emp)                         | grenadier      |   5.267 |     10.443 |            35.267 |             7.798 |
| Granat EMP (emp)                         | gunner         |   3.767 |     11.947 |            27.767 |             8.103 |
| Granat EMP (emp)                         | hacker         |   1.267 |     18.947 |            12.767 |             9.399 |
| Granat EMP (emp)                         | heavyGunner    |   8.267 |      9.677 |            50.267 |             7.958 |
| Granat EMP (emp)                         | helixGuard     |   6.767 |      9.606 |            42.767 |             7.599 |
| Granat EMP (emp)                         | helixMedic     |   2.517 |     12.715 |            20.267 |             7.895 |
| Granat EMP (emp)                         | hunter         |   3.767 |     12.743 |            27.767 |             8.643 |
| Granat EMP (emp)                         | illusionist    |   5.267 |     10.443 |            35.267 |             7.798 |
| Granat EMP (emp)                         | jammer         |   5.267 |     10.443 |            35.267 |             7.798 |
| Granat EMP (emp)                         | laserTurret    |   8.267 |      9.677 |            50.267 |             7.958 |
| Granat EMP (emp)                         | leaper         |   3.767 |     11.681 |            27.767 |             7.923 |
| Granat EMP (emp)                         | minelayer      |   3.767 |     11.150 |            27.767 |             7.563 |
| Granat EMP (emp)                         | monk           |   3.767 |     12.212 |            27.767 |             8.283 |
| Granat EMP (emp)                         | mortarman      |   3.767 |     13.274 |            27.767 |             9.004 |
| Granat EMP (emp)                         | netter         |   3.767 |     12.743 |            27.767 |             8.643 |
| Granat EMP (emp)                         | pistolero      |   2.517 |     11.921 |            20.267 |             7.401 |
| Granat EMP (emp)                         | poisoner       |   2.517 |     12.715 |            20.267 |             7.895 |
| Granat EMP (emp)                         | ram            |   9.767 |     10.239 |            57.767 |             8.656 |
| Granat EMP (emp)                         | rocketeer      |   6.767 |     10.345 |            42.767 |             8.184 |
| Granat EMP (emp)                         | rozstrojony    |   3.767 |     11.947 |            27.767 |             8.103 |
| Granat EMP (emp)                         | sentinelMech   |  24.767 |      9.085 |                 ∞ |             8.417 |
| Granat EMP (emp)                         | shade          |   3.767 |     13.274 |            27.767 |             9.004 |
| Granat EMP (emp)                         | shieldDrone    |   2.517 |     11.921 |            20.267 |             7.401 |
| Granat EMP (emp)                         | shielder       |   9.767 |      9.215 |            57.767 |             7.790 |
| Granat EMP (emp)                         | shotgunner     |   5.267 |      9.873 |            35.267 |             7.372 |
| Granat EMP (emp)                         | signaler       |   3.767 |     10.619 |            27.767 |             7.203 |
| Granat EMP (emp)                         | sniper         |   2.517 |     13.907 |            20.267 |             8.635 |
| Granat EMP (emp)                         | spider         |   5.267 |     10.443 |            35.267 |             7.798 |
| Granat EMP (emp)                         | spotter        |   3.767 |     10.088 |            27.767 |             6.843 |
| Granat EMP (emp)                         | swarmNest      |   3.767 |     11.150 |            27.767 |             7.563 |
| Granat EMP (emp)                         | tunnelRat      |   2.517 |     10.331 |            20.267 |             6.414 |
| Granat EMP (emp)                         | turret         |   6.767 |     10.345 |            42.767 |             8.184 |
| Granat EMP (emp)                         | warden         |   3.767 |     11.947 |            27.767 |             8.103 |
| FAMAS-F3 (famasF3)                       | absorber       |   0.217 |    295.385 |             1.283 |           249.351 |
| FAMAS-F3 (famasF3)                       | assaulter      |   0.150 |    400.000 |             0.950 |           315.789 |
| FAMAS-F3 (famasF3)                       | bastion        |   0.217 |    323.077 |             1.283 |           272.727 |
| FAMAS-F3 (famasF3)                       | bladeDancer    |   0.150 |    280.000 |             0.950 |           221.053 |
| FAMAS-F3 (famasF3)                       | blinker        |   0.150 |    280.000 |             0.950 |           221.053 |
| FAMAS-F3 (famasF3)                       | bombDrone      |   0.017 |   1200.000 |             0.283 |           352.941 |
| FAMAS-F3 (famasF3)                       | bomber         |   0.083 |    480.000 |             0.617 |           324.324 |
| FAMAS-F3 (famasF3)                       | broodMother    |   0.217 |    369.231 |             1.283 |           311.688 |
| FAMAS-F3 (famasF3)                       | caller         |   0.083 |    480.000 |             0.617 |           324.324 |
| FAMAS-F3 (famasF3)                       | carapace       |   0.350 |    342.857 |             1.950 |           307.692 |
| FAMAS-F3 (famasF3)                       | chainer        |   0.217 |    286.154 |             1.283 |           241.558 |
| FAMAS-F3 (famasF3)                       | chimera        |   0.683 |    321.951 |             5.050 |           217.822 |
| FAMAS-F3 (famasF3)                       | colossus       |   0.283 |    317.647 |             1.617 |           278.351 |
| FAMAS-F3 (famasF3)                       | crawler        |   0.017 |   1080.000 |             0.283 |           317.647 |
| FAMAS-F3 (famasF3)                       | crusher        |   0.283 |    300.000 |             1.617 |           262.887 |
| FAMAS-F3 (famasF3)                       | drone          |   0.017 |   1080.000 |             0.283 |           317.647 |
| FAMAS-F3 (famasF3)                       | engineer       |   0.150 |    366.667 |             0.950 |           289.474 |
| FAMAS-F3 (famasF3)                       | engineerTurret |   0.083 |    480.000 |             0.617 |           324.324 |
| FAMAS-F3 (famasF3)                       | executor       |   0.683 |    321.951 |             5.050 |           217.822 |
| FAMAS-F3 (famasF3)                       | flamer         |   0.150 |    400.000 |             0.950 |           315.789 |
| FAMAS-F3 (famasF3)                       | grenadier      |   0.150 |    366.667 |             0.950 |           289.474 |
| FAMAS-F3 (famasF3)                       | gunner         |   0.150 |    300.000 |             0.950 |           236.842 |
| FAMAS-F3 (famasF3)                       | hacker         |   0.083 |    288.000 |             0.617 |           194.595 |
| FAMAS-F3 (famasF3)                       | heavyGunner    |   0.217 |    369.231 |             1.283 |           311.688 |
| FAMAS-F3 (famasF3)                       | helixGuard     |   0.217 |    300.000 |             1.283 |           253.247 |
| FAMAS-F3 (famasF3)                       | helixMedic     |   0.083 |    384.000 |             0.617 |           259.459 |
| FAMAS-F3 (famasF3)                       | hunter         |   0.150 |    320.000 |             0.950 |           252.632 |
| FAMAS-F3 (famasF3)                       | illusionist    |   0.150 |    366.667 |             0.950 |           289.474 |
| FAMAS-F3 (famasF3)                       | jammer         |   0.150 |    366.667 |             0.950 |           289.474 |
| FAMAS-F3 (famasF3)                       | laserTurret    |   0.217 |    369.231 |             1.283 |           311.688 |
| FAMAS-F3 (famasF3)                       | leaper         |   0.150 |    293.333 |             0.950 |           231.579 |
| FAMAS-F3 (famasF3)                       | minelayer      |   0.150 |    280.000 |             0.950 |           221.053 |
| FAMAS-F3 (famasF3)                       | monk           |   0.150 |    306.667 |             0.950 |           242.105 |
| FAMAS-F3 (famasF3)                       | mortarman      |   0.150 |    333.333 |             0.950 |           263.158 |
| FAMAS-F3 (famasF3)                       | netter         |   0.150 |    320.000 |             0.950 |           252.632 |
| FAMAS-F3 (famasF3)                       | pistolero      |   0.083 |    360.000 |             0.617 |           243.243 |
| FAMAS-F3 (famasF3)                       | poisoner       |   0.083 |    384.000 |             0.617 |           259.459 |
| FAMAS-F3 (famasF3)                       | ram            |   0.283 |    352.941 |             1.617 |           309.278 |
| FAMAS-F3 (famasF3)                       | rocketeer      |   0.217 |    323.077 |             1.283 |           272.727 |
| FAMAS-F3 (famasF3)                       | rozstrojony    |   0.150 |    300.000 |             0.950 |           236.842 |
| FAMAS-F3 (famasF3)                       | sentinelMech   |   0.750 |    300.000 |             6.817 |           165.037 |
| FAMAS-F3 (famasF3)                       | shade          |   0.150 |    333.333 |             0.950 |           263.158 |
| FAMAS-F3 (famasF3)                       | shieldDrone    |   0.083 |    360.000 |             0.617 |           243.243 |
| FAMAS-F3 (famasF3)                       | shielder       |   0.283 |    317.647 |             1.617 |           278.351 |
| FAMAS-F3 (famasF3)                       | shotgunner     |   0.150 |    346.667 |             0.950 |           273.684 |
| FAMAS-F3 (famasF3)                       | signaler       |   0.083 |    480.000 |             0.617 |           324.324 |
| FAMAS-F3 (famasF3)                       | sniper         |   0.083 |    420.000 |             0.617 |           283.784 |
| FAMAS-F3 (famasF3)                       | spider         |   0.150 |    366.667 |             0.950 |           289.474 |
| FAMAS-F3 (famasF3)                       | spotter        |   0.083 |    456.000 |             0.617 |           308.108 |
| FAMAS-F3 (famasF3)                       | swarmNest      |   0.150 |    280.000 |             0.950 |           221.053 |
| FAMAS-F3 (famasF3)                       | tunnelRat      |   0.083 |    312.000 |             0.617 |           210.811 |
| FAMAS-F3 (famasF3)                       | turret         |   0.217 |    323.077 |             1.283 |           272.727 |
| FAMAS-F3 (famasF3)                       | warden         |   0.150 |    300.000 |             0.950 |           236.842 |
| Pędnik (kineticScatter)                  | absorber       |   0.017 |   3840.000 |             2.883 |           110.983 |
| Pędnik (kineticScatter)                  | assaulter      |   0.017 |   3600.000 |             2.883 |           104.046 |
| Pędnik (kineticScatter)                  | bastion        |   0.733 |     95.455 |             6.467 |            54.124 |
| Pędnik (kineticScatter)                  | bladeDancer    |   0.017 |   2520.000 |             2.883 |            72.832 |
| Pędnik (kineticScatter)                  | blinker        |   0.017 |   2520.000 |             2.883 |            72.832 |
| Pędnik (kineticScatter)                  | bombDrone      |   0.017 |   1200.000 |             2.883 |            34.682 |
| Pędnik (kineticScatter)                  | bomber         |   0.017 |   2400.000 |             2.883 |            69.364 |
| Pędnik (kineticScatter)                  | broodMother    |   0.733 |    109.091 |             6.467 |            61.856 |
| Pędnik (kineticScatter)                  | caller         |   0.017 |   2400.000 |             2.883 |            69.364 |
| Pędnik (kineticScatter)                  | carapace       |   0.733 |    163.636 |             6.467 |            92.784 |
| Pędnik (kineticScatter)                  | chainer        |   0.017 |   3720.000 |             2.883 |           107.514 |
| Pędnik (kineticScatter)                  | chimera        |   2.167 |    101.538 |            14.417 |            76.301 |
| Pędnik (kineticScatter)                  | colossus       |   0.733 |    122.727 |             6.467 |            69.588 |
| Pędnik (kineticScatter)                  | crawler        |   0.017 |   1080.000 |             2.883 |            31.214 |
| Pędnik (kineticScatter)                  | crusher        |   0.733 |    115.909 |             6.467 |            65.722 |
| Pędnik (kineticScatter)                  | drone          |   0.017 |   1080.000 |             2.883 |            31.214 |
| Pędnik (kineticScatter)                  | engineer       |   0.017 |   3300.000 |             2.883 |            95.376 |
| Pędnik (kineticScatter)                  | engineerTurret |   0.017 |   2400.000 |             2.883 |            69.364 |
| Pędnik (kineticScatter)                  | executor       |   2.167 |    101.538 |            14.417 |            76.301 |
| Pędnik (kineticScatter)                  | flamer         |   0.017 |   3600.000 |             2.883 |           104.046 |
| Pędnik (kineticScatter)                  | grenadier      |   0.017 |   3300.000 |             2.883 |            95.376 |
| Pędnik (kineticScatter)                  | gunner         |   0.017 |   2700.000 |             2.883 |            78.035 |
| Pędnik (kineticScatter)                  | hacker         |   0.017 |   1440.000 |             2.883 |            41.618 |
| Pędnik (kineticScatter)                  | heavyGunner    |   0.733 |    109.091 |             6.467 |            61.856 |
| Pędnik (kineticScatter)                  | helixGuard     |   0.017 |   3900.000 |             2.883 |           112.717 |
| Pędnik (kineticScatter)                  | helixMedic     |   0.017 |   1920.000 |             2.883 |            55.491 |
| Pędnik (kineticScatter)                  | hunter         |   0.017 |   2880.000 |             2.883 |            83.237 |
| Pędnik (kineticScatter)                  | illusionist    |   0.017 |   3300.000 |             2.883 |            95.376 |
| Pędnik (kineticScatter)                  | jammer         |   0.017 |   3300.000 |             2.883 |            95.376 |
| Pędnik (kineticScatter)                  | laserTurret    |   0.733 |    109.091 |             6.467 |            61.856 |
| Pędnik (kineticScatter)                  | leaper         |   0.017 |   2640.000 |             2.883 |            76.301 |
| Pędnik (kineticScatter)                  | minelayer      |   0.017 |   2520.000 |             2.883 |            72.832 |
| Pędnik (kineticScatter)                  | monk           |   0.017 |   2760.000 |             2.883 |            79.769 |
| Pędnik (kineticScatter)                  | mortarman      |   0.017 |   3000.000 |             2.883 |            86.705 |
| Pędnik (kineticScatter)                  | netter         |   0.017 |   2880.000 |             2.883 |            83.237 |
| Pędnik (kineticScatter)                  | pistolero      |   0.017 |   1800.000 |             2.883 |            52.023 |
| Pędnik (kineticScatter)                  | poisoner       |   0.017 |   1920.000 |             2.883 |            55.491 |
| Pędnik (kineticScatter)                  | ram            |   0.733 |    136.364 |             6.467 |            77.320 |
| Pędnik (kineticScatter)                  | rocketeer      |   0.733 |     95.455 |             6.467 |            54.124 |
| Pędnik (kineticScatter)                  | rozstrojony    |   0.017 |   2700.000 |             2.883 |            78.035 |
| Pędnik (kineticScatter)                  | sentinelMech   |   2.167 |    103.846 |            14.417 |            78.035 |
| Pędnik (kineticScatter)                  | shade          |   0.017 |   3000.000 |             2.883 |            86.705 |
| Pędnik (kineticScatter)                  | shieldDrone    |   0.017 |   1800.000 |             2.883 |            52.023 |
| Pędnik (kineticScatter)                  | shielder       |   0.733 |    122.727 |             6.467 |            69.588 |
| Pędnik (kineticScatter)                  | shotgunner     |   0.017 |   3120.000 |             2.883 |            90.173 |
| Pędnik (kineticScatter)                  | signaler       |   0.017 |   2400.000 |             2.883 |            69.364 |
| Pędnik (kineticScatter)                  | sniper         |   0.017 |   2100.000 |             2.883 |            60.694 |
| Pędnik (kineticScatter)                  | spider         |   0.017 |   3300.000 |             2.883 |            95.376 |
| Pędnik (kineticScatter)                  | spotter        |   0.017 |   2280.000 |             2.883 |            65.896 |
| Pędnik (kineticScatter)                  | swarmNest      |   0.017 |   2520.000 |             2.883 |            72.832 |
| Pędnik (kineticScatter)                  | tunnelRat      |   0.017 |   1560.000 |             2.883 |            45.087 |
| Pędnik (kineticScatter)                  | turret         |   0.733 |     95.455 |             6.467 |            54.124 |
| Pędnik (kineticScatter)                  | warden         |   0.017 |   2700.000 |             2.883 |            78.035 |
| Krosno (loom)                            | absorber       |   0.750 |     85.333 |             7.417 |            43.146 |
| Krosno (loom)                            | assaulter      |   0.750 |     80.000 |             7.417 |            40.449 |
| Krosno (loom)                            | bastion        |   0.750 |     93.333 |             7.417 |            47.191 |
| Krosno (loom)                            | bladeDancer    |   0.383 |    109.565 |             4.450 |            47.191 |
| Krosno (loom)                            | blinker        |   0.383 |    109.565 |             4.450 |            47.191 |
| Krosno (loom)                            | bombDrone      |   0.017 |   1200.000 |             1.483 |            67.416 |
| Krosno (loom)                            | bomber         |   0.383 |    104.348 |             4.450 |            44.944 |
| Krosno (loom)                            | broodMother    |   0.750 |    106.667 |             7.417 |            53.933 |
| Krosno (loom)                            | caller         |   0.383 |    104.348 |             4.450 |            44.944 |
| Krosno (loom)                            | carapace       |   1.483 |     80.899 |            13.350 |            44.944 |
| Krosno (loom)                            | chainer        |   0.750 |     82.667 |             7.417 |            41.798 |
| Krosno (loom)                            | chimera        |   2.583 |     85.161 |            22.250 |            49.438 |
| Krosno (loom)                            | colossus       |   1.117 |     80.597 |            10.383 |            43.339 |
| Krosno (loom)                            | crawler        |   0.017 |   1080.000 |             1.483 |            60.674 |
| Krosno (loom)                            | crusher        |   1.117 |     76.119 |            10.383 |            40.931 |
| Krosno (loom)                            | drone          |   0.017 |   1080.000 |             1.483 |            60.674 |
| Krosno (loom)                            | engineer       |   0.383 |    143.478 |             4.450 |            61.798 |
| Krosno (loom)                            | engineerTurret |   0.383 |    104.348 |             4.450 |            44.944 |
| Krosno (loom)                            | executor       |   2.583 |     85.161 |            22.250 |            49.438 |
| Krosno (loom)                            | flamer         |   0.750 |     80.000 |             7.417 |            40.449 |
| Krosno (loom)                            | grenadier      |   0.383 |    143.478 |             4.450 |            61.798 |
| Krosno (loom)                            | gunner         |   0.383 |    117.391 |             4.450 |            50.562 |
| Krosno (loom)                            | hacker         |   0.017 |   1440.000 |             1.483 |            80.899 |
| Krosno (loom)                            | heavyGunner    |   0.750 |    106.667 |             7.417 |            53.933 |
| Krosno (loom)                            | helixGuard     |   0.750 |     86.667 |             7.417 |            43.820 |
| Krosno (loom)                            | helixMedic     |   0.383 |     83.478 |             4.450 |            35.955 |
| Krosno (loom)                            | hunter         |   0.383 |    125.217 |             4.450 |            53.933 |
| Krosno (loom)                            | illusionist    |   0.383 |    143.478 |             4.450 |            61.798 |
| Krosno (loom)                            | jammer         |   0.383 |    143.478 |             4.450 |            61.798 |
| Krosno (loom)                            | laserTurret    |   0.750 |    106.667 |             7.417 |            53.933 |
| Krosno (loom)                            | leaper         |   0.383 |    114.783 |             4.450 |            49.438 |
| Krosno (loom)                            | minelayer      |   0.383 |    109.565 |             4.450 |            47.191 |
| Krosno (loom)                            | monk           |   0.383 |    120.000 |             4.450 |            51.685 |
| Krosno (loom)                            | mortarman      |   0.383 |    130.435 |             4.450 |            56.180 |
| Krosno (loom)                            | netter         |   0.383 |    125.217 |             4.450 |            53.933 |
| Krosno (loom)                            | pistolero      |   0.383 |     78.261 |             4.450 |            33.708 |
| Krosno (loom)                            | poisoner       |   0.383 |     83.478 |             4.450 |            35.955 |
| Krosno (loom)                            | ram            |   1.117 |     89.552 |            10.383 |            48.154 |
| Krosno (loom)                            | rocketeer      |   0.750 |     93.333 |             7.417 |            47.191 |
| Krosno (loom)                            | rozstrojony    |   0.383 |    117.391 |             4.450 |            50.562 |
| Krosno (loom)                            | sentinelMech   |   2.950 |     76.271 |            25.217 |            44.613 |
| Krosno (loom)                            | shade          |   0.383 |    130.435 |             4.450 |            56.180 |
| Krosno (loom)                            | shieldDrone    |   0.383 |     78.261 |             4.450 |            33.708 |
| Krosno (loom)                            | shielder       |   1.117 |     80.597 |            10.383 |            43.339 |
| Krosno (loom)                            | shotgunner     |   0.383 |    135.652 |             4.450 |            58.427 |
| Krosno (loom)                            | signaler       |   0.383 |    104.348 |             4.450 |            44.944 |
| Krosno (loom)                            | sniper         |   0.383 |     91.304 |             4.450 |            39.326 |
| Krosno (loom)                            | spider         |   0.383 |    143.478 |             4.450 |            61.798 |
| Krosno (loom)                            | spotter        |   0.383 |     99.130 |             4.450 |            42.697 |
| Krosno (loom)                            | swarmNest      |   0.383 |    109.565 |             4.450 |            47.191 |
| Krosno (loom)                            | tunnelRat      |   0.017 |   1560.000 |             1.483 |            87.640 |
| Krosno (loom)                            | turret         |   0.750 |     93.333 |             7.417 |            47.191 |
| Krosno (loom)                            | warden         |   0.383 |    117.391 |             4.450 |            50.562 |
| M260 (m260)                              | absorber       |   0.350 |    182.857 |             2.017 |           158.678 |
| M260 (m260)                              | assaulter      |   0.350 |    171.429 |             2.017 |           148.760 |
| M260 (m260)                              | bastion        |   0.350 |    200.000 |             2.017 |           173.554 |
| M260 (m260)                              | bladeDancer    |   0.183 |    229.091 |             1.183 |           177.465 |
| M260 (m260)                              | blinker        |   0.183 |    229.091 |             1.183 |           177.465 |
| M260 (m260)                              | bombDrone      |   0.100 |    200.000 |             0.767 |           130.435 |
| M260 (m260)                              | bomber         |   0.183 |    218.182 |             1.183 |           169.014 |
| M260 (m260)                              | broodMother    |   0.433 |    184.615 |             2.433 |           164.384 |
| M260 (m260)                              | caller         |   0.183 |    218.182 |             1.183 |           169.014 |
| M260 (m260)                              | carapace       |   0.683 |    175.610 |             3.683 |           162.896 |
| M260 (m260)                              | chainer        |   0.350 |    177.143 |             2.017 |           153.719 |
| M260 (m260)                              | chimera        |   1.267 |    173.684 |             6.600 |           166.667 |
| M260 (m260)                              | colossus       |   0.517 |    174.194 |             2.850 |           157.895 |
| M260 (m260)                              | crawler        |   0.100 |    180.000 |             0.767 |           117.391 |
| M260 (m260)                              | crusher        |   0.517 |    164.516 |             2.850 |           149.123 |
| M260 (m260)                              | drone          |   0.100 |    180.000 |             0.767 |           117.391 |
| M260 (m260)                              | engineer       |   0.267 |    206.250 |             1.600 |           171.875 |
| M260 (m260)                              | engineerTurret |   0.183 |    218.182 |             1.183 |           169.014 |
| M260 (m260)                              | executor       |   1.267 |    173.684 |             6.600 |           166.667 |
| M260 (m260)                              | flamer         |   0.350 |    171.429 |             2.017 |           148.760 |
| M260 (m260)                              | grenadier      |   0.267 |    206.250 |             1.600 |           171.875 |
| M260 (m260)                              | gunner         |   0.267 |    168.750 |             1.600 |           140.625 |
| M260 (m260)                              | hacker         |   0.100 |    240.000 |             0.767 |           156.522 |
| M260 (m260)                              | heavyGunner    |   0.433 |    184.615 |             2.433 |           164.384 |
| M260 (m260)                              | helixGuard     |   0.350 |    185.714 |             2.017 |           161.157 |
| M260 (m260)                              | helixMedic     |   0.183 |    174.545 |             1.183 |           135.211 |
| M260 (m260)                              | hunter         |   0.267 |    180.000 |             1.600 |           150.000 |
| M260 (m260)                              | illusionist    |   0.267 |    206.250 |             1.600 |           171.875 |
| M260 (m260)                              | jammer         |   0.267 |    206.250 |             1.600 |           171.875 |
| M260 (m260)                              | laserTurret    |   0.433 |    184.615 |             2.433 |           164.384 |
| M260 (m260)                              | leaper         |   0.267 |    165.000 |             1.600 |           137.500 |
| M260 (m260)                              | minelayer      |   0.183 |    229.091 |             1.183 |           177.465 |
| M260 (m260)                              | monk           |   0.267 |    172.500 |             1.600 |           143.750 |
| M260 (m260)                              | mortarman      |   0.267 |    187.500 |             1.600 |           156.250 |
| M260 (m260)                              | netter         |   0.267 |    180.000 |             1.600 |           150.000 |
| M260 (m260)                              | pistolero      |   0.183 |    163.636 |             1.183 |           126.761 |
| M260 (m260)                              | poisoner       |   0.183 |    174.545 |             1.183 |           135.211 |
| M260 (m260)                              | ram            |   0.600 |    166.667 |             3.267 |           153.061 |
| M260 (m260)                              | rocketeer      |   0.350 |    200.000 |             2.017 |           173.554 |
| M260 (m260)                              | rozstrojony    |   0.267 |    168.750 |             1.600 |           140.625 |
| M260 (m260)                              | sentinelMech   |   1.350 |    166.667 |             7.017 |           160.333 |
| M260 (m260)                              | shade          |   0.267 |    187.500 |             1.600 |           156.250 |
| M260 (m260)                              | shieldDrone    |   0.183 |    163.636 |             1.183 |           126.761 |
| M260 (m260)                              | shielder       |   0.517 |    174.194 |             2.850 |           157.895 |
| M260 (m260)                              | shotgunner     |   0.267 |    195.000 |             1.600 |           162.500 |
| M260 (m260)                              | signaler       |   0.183 |    218.182 |             1.183 |           169.014 |
| M260 (m260)                              | sniper         |   0.183 |    190.909 |             1.183 |           147.887 |
| M260 (m260)                              | spider         |   0.267 |    206.250 |             1.600 |           171.875 |
| M260 (m260)                              | spotter        |   0.183 |    207.273 |             1.183 |           160.563 |
| M260 (m260)                              | swarmNest      |   0.183 |    229.091 |             1.183 |           177.465 |
| M260 (m260)                              | tunnelRat      |   0.100 |    260.000 |             0.767 |           169.565 |
| M260 (m260)                              | turret         |   0.350 |    200.000 |             2.017 |           173.554 |
| M260 (m260)                              | warden         |   0.267 |    168.750 |             1.600 |           140.625 |
| Paralaksa (parallax)                     | absorber       |   0.400 |    160.000 |             2.867 |           111.628 |
| Paralaksa (parallax)                     | assaulter      |   0.400 |    150.000 |             2.867 |           104.651 |
| Paralaksa (parallax)                     | bastion        |   0.400 |    175.000 |             2.867 |           122.093 |
| Paralaksa (parallax)                     | bladeDancer    |   0.400 |    105.000 |             2.867 |            73.256 |
| Paralaksa (parallax)                     | blinker        |   0.400 |    105.000 |             2.867 |            73.256 |
| Paralaksa (parallax)                     | bombDrone      |   0.017 |   1200.000 |             1.250 |            80.000 |
| Paralaksa (parallax)                     | bomber         |   0.400 |    100.000 |             2.867 |            69.767 |
| Paralaksa (parallax)                     | broodMother    |   0.400 |    200.000 |             2.867 |           139.535 |
| Paralaksa (parallax)                     | caller         |   0.400 |    100.000 |             2.867 |            69.767 |
| Paralaksa (parallax)                     | carapace       |   1.017 |    118.033 |             5.950 |           100.840 |
| Paralaksa (parallax)                     | chainer        |   0.400 |    155.000 |             2.867 |           108.140 |
| Paralaksa (parallax)                     | chimera        |   1.633 |    134.694 |             9.033 |           121.771 |
| Paralaksa (parallax)                     | colossus       |   0.633 |    142.105 |             4.333 |           103.846 |
| Paralaksa (parallax)                     | crawler        |   0.017 |   1080.000 |             1.250 |            72.000 |
| Paralaksa (parallax)                     | crusher        |   0.633 |    134.211 |             4.333 |            98.077 |
| Paralaksa (parallax)                     | drone          |   0.017 |   1080.000 |             1.250 |            72.000 |
| Paralaksa (parallax)                     | engineer       |   0.400 |    137.500 |             2.867 |            95.930 |
| Paralaksa (parallax)                     | engineerTurret |   0.400 |    100.000 |             2.867 |            69.767 |
| Paralaksa (parallax)                     | executor       |   1.633 |    134.694 |             9.033 |           121.771 |
| Paralaksa (parallax)                     | flamer         |   0.400 |    150.000 |             2.867 |           104.651 |
| Paralaksa (parallax)                     | grenadier      |   0.400 |    137.500 |             2.867 |            95.930 |
| Paralaksa (parallax)                     | gunner         |   0.400 |    112.500 |             2.867 |            78.488 |
| Paralaksa (parallax)                     | hacker         |   0.017 |   1440.000 |             1.250 |            96.000 |
| Paralaksa (parallax)                     | heavyGunner    |   0.400 |    200.000 |             2.867 |           139.535 |
| Paralaksa (parallax)                     | helixGuard     |   0.400 |    162.500 |             2.867 |           113.372 |
| Paralaksa (parallax)                     | helixMedic     |   0.017 |   1920.000 |             1.250 |           128.000 |
| Paralaksa (parallax)                     | hunter         |   0.400 |    120.000 |             2.867 |            83.721 |
| Paralaksa (parallax)                     | illusionist    |   0.400 |    137.500 |             2.867 |            95.930 |
| Paralaksa (parallax)                     | jammer         |   0.400 |    137.500 |             2.867 |            95.930 |
| Paralaksa (parallax)                     | laserTurret    |   0.400 |    200.000 |             2.867 |           139.535 |
| Paralaksa (parallax)                     | leaper         |   0.400 |    110.000 |             2.867 |            76.744 |
| Paralaksa (parallax)                     | minelayer      |   0.400 |    105.000 |             2.867 |            73.256 |
| Paralaksa (parallax)                     | monk           |   0.400 |    115.000 |             2.867 |            80.233 |
| Paralaksa (parallax)                     | mortarman      |   0.400 |    125.000 |             2.867 |            87.209 |
| Paralaksa (parallax)                     | netter         |   0.400 |    120.000 |             2.867 |            83.721 |
| Paralaksa (parallax)                     | pistolero      |   0.017 |   1800.000 |             1.250 |           120.000 |
| Paralaksa (parallax)                     | poisoner       |   0.017 |   1920.000 |             1.250 |           128.000 |
| Paralaksa (parallax)                     | ram            |   0.633 |    157.895 |             4.333 |           115.385 |
| Paralaksa (parallax)                     | rocketeer      |   0.400 |    175.000 |             2.867 |           122.093 |
| Paralaksa (parallax)                     | rozstrojony    |   0.400 |    112.500 |             2.867 |            78.488 |
| Paralaksa (parallax)                     | sentinelMech   |   1.633 |    137.755 |             9.033 |           124.539 |
| Paralaksa (parallax)                     | shade          |   0.400 |    125.000 |             2.867 |            87.209 |
| Paralaksa (parallax)                     | shieldDrone    |   0.017 |   1800.000 |             1.250 |           120.000 |
| Paralaksa (parallax)                     | shielder       |   0.633 |    142.105 |             4.333 |           103.846 |
| Paralaksa (parallax)                     | shotgunner     |   0.400 |    130.000 |             2.867 |            90.698 |
| Paralaksa (parallax)                     | signaler       |   0.400 |    100.000 |             2.867 |            69.767 |
| Paralaksa (parallax)                     | sniper         |   0.400 |     87.500 |             2.867 |            61.047 |
| Paralaksa (parallax)                     | spider         |   0.400 |    137.500 |             2.867 |            95.930 |
| Paralaksa (parallax)                     | spotter        |   0.400 |     95.000 |             2.867 |            66.279 |
| Paralaksa (parallax)                     | swarmNest      |   0.400 |    105.000 |             2.867 |            73.256 |
| Paralaksa (parallax)                     | tunnelRat      |   0.017 |   1560.000 |             1.250 |           104.000 |
| Paralaksa (parallax)                     | turret         |   0.400 |    175.000 |             2.867 |           122.093 |
| Paralaksa (parallax)                     | warden         |   0.400 |    112.500 |             2.867 |            78.488 |
| Pistolet (pistol)                        | absorber       |   0.267 |    240.000 |             2.267 |           141.176 |
| Pistolet (pistol)                        | assaulter      |   0.267 |    225.000 |             2.267 |           132.353 |
| Pistolet (pistol)                        | bastion        |   0.517 |    135.484 |             4.767 |            73.427 |
| Pistolet (pistol)                        | bladeDancer    |   0.267 |    157.500 |             2.267 |            92.647 |
| Pistolet (pistol)                        | blinker        |   0.267 |    157.500 |             2.267 |            92.647 |
| Pistolet (pistol)                        | bombDrone      |   0.017 |   1200.000 |             1.017 |            98.361 |
| Pistolet (pistol)                        | bomber         |   0.267 |    150.000 |             2.267 |            88.235 |
| Pistolet (pistol)                        | broodMother    |   0.517 |    154.839 |             4.767 |            83.916 |
| Pistolet (pistol)                        | caller         |   0.267 |    150.000 |             2.267 |            88.235 |
| Pistolet (pistol)                        | carapace       |   0.767 |    156.522 |             7.267 |            82.569 |
| Pistolet (pistol)                        | chainer        |   0.267 |    232.500 |             2.267 |           136.765 |
| Pistolet (pistol)                        | chimera        |   1.517 |    145.055 |            13.517 |            81.381 |
| Pistolet (pistol)                        | colossus       |   0.517 |    174.194 |             4.767 |            94.406 |
| Pistolet (pistol)                        | crawler        |   0.017 |   1080.000 |             1.017 |            88.525 |
| Pistolet (pistol)                        | crusher        |   0.517 |    164.516 |             4.767 |            89.161 |
| Pistolet (pistol)                        | drone          |   0.017 |   1080.000 |             1.017 |            88.525 |
| Pistolet (pistol)                        | engineer       |   0.267 |    206.250 |             2.267 |           121.324 |
| Pistolet (pistol)                        | engineerTurret |   0.267 |    150.000 |             2.267 |            88.235 |
| Pistolet (pistol)                        | executor       |   1.517 |    145.055 |            13.517 |            81.381 |
| Pistolet (pistol)                        | flamer         |   0.267 |    225.000 |             2.267 |           132.353 |
| Pistolet (pistol)                        | grenadier      |   0.267 |    206.250 |             2.267 |           121.324 |
| Pistolet (pistol)                        | gunner         |   0.267 |    168.750 |             2.267 |            99.265 |
| Pistolet (pistol)                        | hacker         |   0.017 |   1440.000 |             1.017 |           118.033 |
| Pistolet (pistol)                        | heavyGunner    |   0.517 |    154.839 |             4.767 |            83.916 |
| Pistolet (pistol)                        | helixGuard     |   0.517 |    125.806 |             4.767 |            68.182 |
| Pistolet (pistol)                        | helixMedic     |   0.017 |   1920.000 |             1.017 |           157.377 |
| Pistolet (pistol)                        | hunter         |   0.267 |    180.000 |             2.267 |           105.882 |
| Pistolet (pistol)                        | illusionist    |   0.267 |    206.250 |             2.267 |           121.324 |
| Pistolet (pistol)                        | jammer         |   0.267 |    206.250 |             2.267 |           121.324 |
| Pistolet (pistol)                        | laserTurret    |   0.517 |    154.839 |             4.767 |            83.916 |
| Pistolet (pistol)                        | leaper         |   0.267 |    165.000 |             2.267 |            97.059 |
| Pistolet (pistol)                        | minelayer      |   0.267 |    157.500 |             2.267 |            92.647 |
| Pistolet (pistol)                        | monk           |   0.267 |    172.500 |             2.267 |           101.471 |
| Pistolet (pistol)                        | mortarman      |   0.267 |    187.500 |             2.267 |           110.294 |
| Pistolet (pistol)                        | netter         |   0.267 |    180.000 |             2.267 |           105.882 |
| Pistolet (pistol)                        | pistolero      |   0.017 |   1800.000 |             1.017 |           147.541 |
| Pistolet (pistol)                        | poisoner       |   0.017 |   1920.000 |             1.017 |           157.377 |
| Pistolet (pistol)                        | ram            |   0.767 |    130.435 |             7.267 |            68.807 |
| Pistolet (pistol)                        | rocketeer      |   0.517 |    135.484 |             4.767 |            73.427 |
| Pistolet (pistol)                        | rozstrojony    |   0.267 |    168.750 |             2.267 |            99.265 |
| Pistolet (pistol)                        | sentinelMech   |   1.767 |    127.358 |            14.767 |            76.185 |
| Pistolet (pistol)                        | shade          |   0.267 |    187.500 |             2.267 |           110.294 |
| Pistolet (pistol)                        | shieldDrone    |   0.017 |   1800.000 |             1.017 |           147.541 |
| Pistolet (pistol)                        | shielder       |   0.517 |    174.194 |             4.767 |            94.406 |
| Pistolet (pistol)                        | shotgunner     |   0.267 |    195.000 |             2.267 |           114.706 |
| Pistolet (pistol)                        | signaler       |   0.267 |    150.000 |             2.267 |            88.235 |
| Pistolet (pistol)                        | sniper         |   0.267 |    131.250 |             2.267 |            77.206 |
| Pistolet (pistol)                        | spider         |   0.267 |    206.250 |             2.267 |           121.324 |
| Pistolet (pistol)                        | spotter        |   0.267 |    142.500 |             2.267 |            83.824 |
| Pistolet (pistol)                        | swarmNest      |   0.267 |    157.500 |             2.267 |            92.647 |
| Pistolet (pistol)                        | tunnelRat      |   0.017 |   1560.000 |             1.017 |           127.869 |
| Pistolet (pistol)                        | turret         |   0.517 |    135.484 |             4.767 |            73.427 |
| Pistolet (pistol)                        | warden         |   0.267 |    168.750 |             2.267 |            99.265 |
| PM-45 Szerszeń (pm45)                    | absorber       |   0.950 |     67.368 |             7.950 |            40.252 |
| PM-45 Szerszeń (pm45)                    | assaulter      |   0.817 |     73.469 |             7.283 |            41.190 |
| PM-45 Szerszeń (pm45)                    | bastion        |   0.950 |     73.684 |             7.950 |            44.025 |
| PM-45 Szerszeń (pm45)                    | bladeDancer    |   0.550 |     76.364 |             4.583 |            45.818 |
| PM-45 Szerszeń (pm45)                    | blinker        |   0.550 |     76.364 |             4.583 |            45.818 |
| PM-45 Szerszeń (pm45)                    | bombDrone      |   0.283 |     70.588 |             1.883 |            53.097 |
| PM-45 Szerszeń (pm45)                    | bomber         |   0.550 |     72.727 |             4.583 |            43.636 |
| PM-45 Szerszeń (pm45)                    | broodMother    |   1.083 |     73.846 |             9.983 |            40.067 |
| PM-45 Szerszeń (pm45)                    | caller         |   0.550 |     72.727 |             4.583 |            43.636 |
| PM-45 Szerszeń (pm45)                    | carapace       |   1.750 |     68.571 |            16.050 |            37.383 |
| PM-45 Szerszeń (pm45)                    | chainer        |   0.817 |     75.918 |             7.283 |            42.563 |
| PM-45 Szerszeń (pm45)                    | chimera        |   4.583 |     48.000 |            28.850 |            38.128 |
| PM-45 Szerszeń (pm45)                    | colossus       |   1.217 |     73.973 |            10.650 |            42.254 |
| PM-45 Szerszeń (pm45)                    | crawler        |   0.150 |    120.000 |             1.217 |            73.973 |
| PM-45 Szerszeń (pm45)                    | crusher        |   1.217 |     69.863 |            10.650 |            39.906 |
| PM-45 Szerszeń (pm45)                    | drone          |   0.150 |    120.000 |             1.217 |            73.973 |
| PM-45 Szerszeń (pm45)                    | engineer       |   0.817 |     67.347 |             7.283 |            37.757 |
| PM-45 Szerszeń (pm45)                    | engineerTurret |   0.550 |     72.727 |             4.583 |            43.636 |
| PM-45 Szerszeń (pm45)                    | executor       |   4.583 |     48.000 |            28.850 |            38.128 |
| PM-45 Szerszeń (pm45)                    | flamer         |   0.817 |     73.469 |             7.283 |            41.190 |
| PM-45 Szerszeń (pm45)                    | grenadier      |   0.817 |     67.347 |             7.283 |            37.757 |
| PM-45 Szerszeń (pm45)                    | gunner         |   0.550 |     81.818 |             4.583 |            49.091 |
| PM-45 Szerszeń (pm45)                    | hacker         |   0.283 |     84.706 |             1.883 |            63.717 |
| PM-45 Szerszeń (pm45)                    | heavyGunner    |   1.083 |     73.846 |             9.983 |            40.067 |
| PM-45 Szerszeń (pm45)                    | helixGuard     |   0.950 |     68.421 |             7.950 |            40.881 |
| PM-45 Szerszeń (pm45)                    | helixMedic     |   0.417 |     76.800 |             2.550 |            62.745 |
| PM-45 Szerszeń (pm45)                    | hunter         |   0.683 |     70.244 |             5.250 |            45.714 |
| PM-45 Szerszeń (pm45)                    | illusionist    |   0.817 |     67.347 |             7.283 |            37.757 |
| PM-45 Szerszeń (pm45)                    | jammer         |   0.817 |     67.347 |             7.283 |            37.757 |
| PM-45 Szerszeń (pm45)                    | laserTurret    |   1.083 |     73.846 |             9.983 |            40.067 |
| PM-45 Szerszeń (pm45)                    | leaper         |   0.550 |     80.000 |             4.583 |            48.000 |
| PM-45 Szerszeń (pm45)                    | minelayer      |   0.550 |     76.364 |             4.583 |            45.818 |
| PM-45 Szerszeń (pm45)                    | monk           |   0.683 |     67.317 |             5.250 |            43.810 |
| PM-45 Szerszeń (pm45)                    | mortarman      |   0.683 |     73.171 |             5.250 |            47.619 |
| PM-45 Szerszeń (pm45)                    | netter         |   0.683 |     70.244 |             5.250 |            45.714 |
| PM-45 Szerszeń (pm45)                    | pistolero      |   0.417 |     72.000 |             2.550 |            58.824 |
| PM-45 Szerszeń (pm45)                    | poisoner       |   0.417 |     76.800 |             2.550 |            62.745 |
| PM-45 Szerszeń (pm45)                    | ram            |   1.483 |     67.416 |            13.350 |            37.453 |
| PM-45 Szerszeń (pm45)                    | rocketeer      |   0.950 |     73.684 |             7.950 |            44.025 |
| PM-45 Szerszeń (pm45)                    | rozstrojony    |   0.550 |     81.818 |             4.583 |            49.091 |
| PM-45 Szerszeń (pm45)                    | sentinelMech   |   4.583 |     49.091 |            28.850 |            38.995 |
| PM-45 Szerszeń (pm45)                    | shade          |   0.683 |     73.171 |             5.250 |            47.619 |
| PM-45 Szerszeń (pm45)                    | shieldDrone    |   0.417 |     72.000 |             2.550 |            58.824 |
| PM-45 Szerszeń (pm45)                    | shielder       |   1.217 |     73.973 |            10.650 |            42.254 |
| PM-45 Szerszeń (pm45)                    | shotgunner     |   0.683 |     76.098 |             5.250 |            49.524 |
| PM-45 Szerszeń (pm45)                    | signaler       |   0.550 |     72.727 |             4.583 |            43.636 |
| PM-45 Szerszeń (pm45)                    | sniper         |   0.417 |     84.000 |             2.550 |            68.627 |
| PM-45 Szerszeń (pm45)                    | spider         |   0.817 |     67.347 |             7.283 |            37.757 |
| PM-45 Szerszeń (pm45)                    | spotter        |   0.550 |     69.091 |             4.583 |            41.455 |
| PM-45 Szerszeń (pm45)                    | swarmNest      |   0.550 |     76.364 |             4.583 |            45.818 |
| PM-45 Szerszeń (pm45)                    | tunnelRat      |   0.283 |     91.765 |             1.883 |            69.027 |
| PM-45 Szerszeń (pm45)                    | turret         |   0.950 |     73.684 |             7.950 |            44.025 |
| PM-45 Szerszeń (pm45)                    | warden         |   0.550 |     81.818 |             4.583 |            49.091 |
| Łuk impulsowy (pulseBow)                 | absorber       |   0.717 |     89.302 |             5.117 |            62.541 |
| Łuk impulsowy (pulseBow)                 | assaulter      |   0.717 |     83.721 |             5.117 |            58.632 |
| Łuk impulsowy (pulseBow)                 | bastion        |   0.717 |     97.674 |             5.117 |            68.404 |
| Łuk impulsowy (pulseBow)                 | bladeDancer    |   0.717 |     58.605 |             5.117 |            41.042 |
| Łuk impulsowy (pulseBow)                 | blinker        |   0.717 |     58.605 |             5.117 |            41.042 |
| Łuk impulsowy (pulseBow)                 | bombDrone      |   0.717 |     27.907 |             5.117 |            19.544 |
| Łuk impulsowy (pulseBow)                 | bomber         |   0.717 |     55.814 |             5.117 |            39.088 |
| Łuk impulsowy (pulseBow)                 | broodMother    |   0.717 |    111.628 |             5.117 |            78.176 |
| Łuk impulsowy (pulseBow)                 | caller         |   0.717 |     55.814 |             5.117 |            39.088 |
| Łuk impulsowy (pulseBow)                 | carapace       |   0.717 |    167.442 |             5.117 |           117.264 |
| Łuk impulsowy (pulseBow)                 | chainer        |   0.717 |     86.512 |             5.117 |            60.586 |
| Łuk impulsowy (pulseBow)                 | chimera        |   1.817 |    121.101 |            10.617 |           103.611 |
| Łuk impulsowy (pulseBow)                 | colossus       |   0.717 |    125.581 |             5.117 |            87.948 |
| Łuk impulsowy (pulseBow)                 | crawler        |   0.717 |     25.116 |             5.117 |            17.590 |
| Łuk impulsowy (pulseBow)                 | crusher        |   0.717 |    118.605 |             5.117 |            83.062 |
| Łuk impulsowy (pulseBow)                 | drone          |   0.717 |     25.116 |             5.117 |            17.590 |
| Łuk impulsowy (pulseBow)                 | engineer       |   0.717 |     76.744 |             5.117 |            53.746 |
| Łuk impulsowy (pulseBow)                 | engineerTurret |   0.717 |     55.814 |             5.117 |            39.088 |
| Łuk impulsowy (pulseBow)                 | executor       |   1.817 |    121.101 |            10.617 |           103.611 |
| Łuk impulsowy (pulseBow)                 | flamer         |   0.717 |     83.721 |             5.117 |            58.632 |
| Łuk impulsowy (pulseBow)                 | grenadier      |   0.717 |     76.744 |             5.117 |            53.746 |
| Łuk impulsowy (pulseBow)                 | gunner         |   0.717 |     62.791 |             5.117 |            43.974 |
| Łuk impulsowy (pulseBow)                 | hacker         |   0.717 |     33.488 |             5.117 |            23.453 |
| Łuk impulsowy (pulseBow)                 | heavyGunner    |   0.717 |    111.628 |             5.117 |            78.176 |
| Łuk impulsowy (pulseBow)                 | helixGuard     |   0.717 |     90.698 |             5.117 |            63.518 |
| Łuk impulsowy (pulseBow)                 | helixMedic     |   0.717 |     44.651 |             5.117 |            31.270 |
| Łuk impulsowy (pulseBow)                 | hunter         |   0.717 |     66.977 |             5.117 |            46.906 |
| Łuk impulsowy (pulseBow)                 | illusionist    |   0.717 |     76.744 |             5.117 |            53.746 |
| Łuk impulsowy (pulseBow)                 | jammer         |   0.717 |     76.744 |             5.117 |            53.746 |
| Łuk impulsowy (pulseBow)                 | laserTurret    |   0.717 |    111.628 |             5.117 |            78.176 |
| Łuk impulsowy (pulseBow)                 | leaper         |   0.717 |     61.395 |             5.117 |            42.997 |
| Łuk impulsowy (pulseBow)                 | minelayer      |   0.717 |     58.605 |             5.117 |            41.042 |
| Łuk impulsowy (pulseBow)                 | monk           |   0.717 |     64.186 |             5.117 |            44.951 |
| Łuk impulsowy (pulseBow)                 | mortarman      |   0.717 |     69.767 |             5.117 |            48.860 |
| Łuk impulsowy (pulseBow)                 | netter         |   0.717 |     66.977 |             5.117 |            46.906 |
| Łuk impulsowy (pulseBow)                 | pistolero      |   0.717 |     41.860 |             5.117 |            29.316 |
| Łuk impulsowy (pulseBow)                 | poisoner       |   0.717 |     44.651 |             5.117 |            31.270 |
| Łuk impulsowy (pulseBow)                 | ram            |   0.717 |    139.535 |             5.117 |            97.720 |
| Łuk impulsowy (pulseBow)                 | rocketeer      |   0.717 |     97.674 |             5.117 |            68.404 |
| Łuk impulsowy (pulseBow)                 | rozstrojony    |   0.717 |     62.791 |             5.117 |            43.974 |
| Łuk impulsowy (pulseBow)                 | sentinelMech   |   1.817 |    123.853 |            10.617 |           105.965 |
| Łuk impulsowy (pulseBow)                 | shade          |   0.717 |     69.767 |             5.117 |            48.860 |
| Łuk impulsowy (pulseBow)                 | shieldDrone    |   0.717 |     41.860 |             5.117 |            29.316 |
| Łuk impulsowy (pulseBow)                 | shielder       |   0.717 |    125.581 |             5.117 |            87.948 |
| Łuk impulsowy (pulseBow)                 | shotgunner     |   0.717 |     72.558 |             5.117 |            50.814 |
| Łuk impulsowy (pulseBow)                 | signaler       |   0.717 |     55.814 |             5.117 |            39.088 |
| Łuk impulsowy (pulseBow)                 | sniper         |   0.717 |     48.837 |             5.117 |            34.202 |
| Łuk impulsowy (pulseBow)                 | spider         |   0.717 |     76.744 |             5.117 |            53.746 |
| Łuk impulsowy (pulseBow)                 | spotter        |   0.717 |     53.023 |             5.117 |            37.134 |
| Łuk impulsowy (pulseBow)                 | swarmNest      |   0.717 |     58.605 |             5.117 |            41.042 |
| Łuk impulsowy (pulseBow)                 | tunnelRat      |   0.717 |     36.279 |             5.117 |            25.407 |
| Łuk impulsowy (pulseBow)                 | turret         |   0.717 |     97.674 |             5.117 |            68.404 |
| Łuk impulsowy (pulseBow)                 | warden         |   0.717 |     62.791 |             5.117 |            43.974 |
| QBZ-195 (qbz195)                         | absorber       |   0.283 |    225.882 |             1.617 |           197.938 |
| QBZ-195 (qbz195)                         | assaulter      |   0.283 |    211.765 |             1.617 |           185.567 |
| QBZ-195 (qbz195)                         | bastion        |   0.283 |    247.059 |             1.617 |           216.495 |
| QBZ-195 (qbz195)                         | bladeDancer    |   0.150 |    280.000 |             0.950 |           221.053 |
| QBZ-195 (qbz195)                         | blinker        |   0.150 |    280.000 |             0.950 |           221.053 |
| QBZ-195 (qbz195)                         | bombDrone      |   0.083 |    240.000 |             0.617 |           162.162 |
| QBZ-195 (qbz195)                         | bomber         |   0.150 |    266.667 |             0.950 |           210.526 |
| QBZ-195 (qbz195)                         | broodMother    |   0.350 |    228.571 |             1.950 |           205.128 |
| QBZ-195 (qbz195)                         | caller         |   0.150 |    266.667 |             0.950 |           210.526 |
| QBZ-195 (qbz195)                         | carapace       |   0.550 |    218.182 |             4.383 |           136.882 |
| QBZ-195 (qbz195)                         | chainer        |   0.283 |    218.824 |             1.617 |           191.753 |
| QBZ-195 (qbz195)                         | chimera        |   1.017 |    216.393 |             9.583 |           114.783 |
| QBZ-195 (qbz195)                         | colossus       |   0.417 |    216.000 |             2.283 |           197.080 |
| QBZ-195 (qbz195)                         | crawler        |   0.083 |    216.000 |             0.617 |           145.946 |
| QBZ-195 (qbz195)                         | crusher        |   0.417 |    204.000 |             2.283 |           186.131 |
| QBZ-195 (qbz195)                         | drone          |   0.083 |    216.000 |             0.617 |           145.946 |
| QBZ-195 (qbz195)                         | engineer       |   0.217 |    253.846 |             1.283 |           214.286 |
| QBZ-195 (qbz195)                         | engineerTurret |   0.150 |    266.667 |             0.950 |           210.526 |
| QBZ-195 (qbz195)                         | executor       |   1.017 |    216.393 |             9.583 |           114.783 |
| QBZ-195 (qbz195)                         | flamer         |   0.283 |    211.765 |             1.617 |           185.567 |
| QBZ-195 (qbz195)                         | grenadier      |   0.217 |    253.846 |             1.283 |           214.286 |
| QBZ-195 (qbz195)                         | gunner         |   0.217 |    207.692 |             1.283 |           175.325 |
| QBZ-195 (qbz195)                         | hacker         |   0.083 |    288.000 |             0.617 |           194.595 |
| QBZ-195 (qbz195)                         | heavyGunner    |   0.350 |    228.571 |             1.950 |           205.128 |
| QBZ-195 (qbz195)                         | helixGuard     |   0.283 |    229.412 |             1.617 |           201.031 |
| QBZ-195 (qbz195)                         | helixMedic     |   0.150 |    213.333 |             0.950 |           168.421 |
| QBZ-195 (qbz195)                         | hunter         |   0.217 |    221.538 |             1.283 |           187.013 |
| QBZ-195 (qbz195)                         | illusionist    |   0.217 |    253.846 |             1.283 |           214.286 |
| QBZ-195 (qbz195)                         | jammer         |   0.217 |    253.846 |             1.283 |           214.286 |
| QBZ-195 (qbz195)                         | laserTurret    |   0.350 |    228.571 |             1.950 |           205.128 |
| QBZ-195 (qbz195)                         | leaper         |   0.217 |    203.077 |             1.283 |           171.429 |
| QBZ-195 (qbz195)                         | minelayer      |   0.150 |    280.000 |             0.950 |           221.053 |
| QBZ-195 (qbz195)                         | monk           |   0.217 |    212.308 |             1.283 |           179.221 |
| QBZ-195 (qbz195)                         | mortarman      |   0.217 |    230.769 |             1.283 |           194.805 |
| QBZ-195 (qbz195)                         | netter         |   0.217 |    221.538 |             1.283 |           187.013 |
| QBZ-195 (qbz195)                         | pistolero      |   0.150 |    200.000 |             0.950 |           157.895 |
| QBZ-195 (qbz195)                         | poisoner       |   0.150 |    213.333 |             0.950 |           168.421 |
| QBZ-195 (qbz195)                         | ram            |   0.483 |    206.897 |             4.050 |           123.457 |
| QBZ-195 (qbz195)                         | rocketeer      |   0.283 |    247.059 |             1.617 |           216.495 |
| QBZ-195 (qbz195)                         | rozstrojony    |   0.217 |    207.692 |             1.283 |           175.325 |
| QBZ-195 (qbz195)                         | sentinelMech   |   1.083 |    207.692 |             9.917 |           113.445 |
| QBZ-195 (qbz195)                         | shade          |   0.217 |    230.769 |             1.283 |           194.805 |
| QBZ-195 (qbz195)                         | shieldDrone    |   0.150 |    200.000 |             0.950 |           157.895 |
| QBZ-195 (qbz195)                         | shielder       |   0.417 |    216.000 |             2.283 |           197.080 |
| QBZ-195 (qbz195)                         | shotgunner     |   0.217 |    240.000 |             1.283 |           202.597 |
| QBZ-195 (qbz195)                         | signaler       |   0.150 |    266.667 |             0.950 |           210.526 |
| QBZ-195 (qbz195)                         | sniper         |   0.150 |    233.333 |             0.950 |           184.211 |
| QBZ-195 (qbz195)                         | spider         |   0.217 |    253.846 |             1.283 |           214.286 |
| QBZ-195 (qbz195)                         | spotter        |   0.150 |    253.333 |             0.950 |           200.000 |
| QBZ-195 (qbz195)                         | swarmNest      |   0.150 |    280.000 |             0.950 |           221.053 |
| QBZ-195 (qbz195)                         | tunnelRat      |   0.083 |    312.000 |             0.617 |           210.811 |
| QBZ-195 (qbz195)                         | turret         |   0.283 |    247.059 |             1.617 |           216.495 |
| QBZ-195 (qbz195)                         | warden         |   0.217 |    207.692 |             1.283 |           175.325 |
| R-90 Dzwon (r90)                         | absorber       |   0.017 |   3840.000 |             3.017 |           106.077 |
| R-90 Dzwon (r90)                         | assaulter      |   0.017 |   3600.000 |             3.017 |            99.448 |
| R-90 Dzwon (r90)                         | bastion        |   0.017 |   4200.000 |             3.017 |           116.022 |
| R-90 Dzwon (r90)                         | bladeDancer    |   0.017 |   2520.000 |             3.017 |            69.613 |
| R-90 Dzwon (r90)                         | blinker        |   0.017 |   2520.000 |             3.017 |            69.613 |
| R-90 Dzwon (r90)                         | bombDrone      |   0.017 |   1200.000 |             3.017 |            33.149 |
| R-90 Dzwon (r90)                         | bomber         |   0.017 |   2400.000 |             3.017 |            66.298 |
| R-90 Dzwon (r90)                         | broodMother    |   0.017 |   4800.000 |             3.017 |           132.597 |
| R-90 Dzwon (r90)                         | caller         |   0.017 |   2400.000 |             3.017 |            66.298 |
| R-90 Dzwon (r90)                         | carapace       |   0.017 |   7200.000 |             3.017 |           198.895 |
| R-90 Dzwon (r90)                         | chainer        |   0.017 |   3720.000 |             3.017 |           102.762 |
| R-90 Dzwon (r90)                         | chimera        |   0.767 |    286.957 |             9.017 |           121.996 |
| R-90 Dzwon (r90)                         | colossus       |   0.017 |   5400.000 |             3.017 |           149.171 |
| R-90 Dzwon (r90)                         | crawler        |   0.017 |   1080.000 |             3.017 |            29.834 |
| R-90 Dzwon (r90)                         | crusher        |   0.017 |   5100.000 |             3.017 |           140.884 |
| R-90 Dzwon (r90)                         | drone          |   0.017 |   1080.000 |             3.017 |            29.834 |
| R-90 Dzwon (r90)                         | engineer       |   0.017 |   3300.000 |             3.017 |            91.160 |
| R-90 Dzwon (r90)                         | engineerTurret |   0.017 |   2400.000 |             3.017 |            66.298 |
| R-90 Dzwon (r90)                         | executor       |   0.767 |    286.957 |             9.017 |           121.996 |
| R-90 Dzwon (r90)                         | flamer         |   0.017 |   3600.000 |             3.017 |            99.448 |
| R-90 Dzwon (r90)                         | grenadier      |   0.017 |   3300.000 |             3.017 |            91.160 |
| R-90 Dzwon (r90)                         | gunner         |   0.017 |   2700.000 |             3.017 |            74.586 |
| R-90 Dzwon (r90)                         | hacker         |   0.017 |   1440.000 |             3.017 |            39.779 |
| R-90 Dzwon (r90)                         | heavyGunner    |   0.017 |   4800.000 |             3.017 |           132.597 |
| R-90 Dzwon (r90)                         | helixGuard     |   0.017 |   3900.000 |             3.017 |           107.735 |
| R-90 Dzwon (r90)                         | helixMedic     |   0.017 |   1920.000 |             3.017 |            53.039 |
| R-90 Dzwon (r90)                         | hunter         |   0.017 |   2880.000 |             3.017 |            79.558 |
| R-90 Dzwon (r90)                         | illusionist    |   0.017 |   3300.000 |             3.017 |            91.160 |
| R-90 Dzwon (r90)                         | jammer         |   0.017 |   3300.000 |             3.017 |            91.160 |
| R-90 Dzwon (r90)                         | laserTurret    |   0.017 |   4800.000 |             3.017 |           132.597 |
| R-90 Dzwon (r90)                         | leaper         |   0.017 |   2640.000 |             3.017 |            72.928 |
| R-90 Dzwon (r90)                         | minelayer      |   0.017 |   2520.000 |             3.017 |            69.613 |
| R-90 Dzwon (r90)                         | monk           |   0.017 |   2760.000 |             3.017 |            76.243 |
| R-90 Dzwon (r90)                         | mortarman      |   0.017 |   3000.000 |             3.017 |            82.873 |
| R-90 Dzwon (r90)                         | netter         |   0.017 |   2880.000 |             3.017 |            79.558 |
| R-90 Dzwon (r90)                         | pistolero      |   0.017 |   1800.000 |             3.017 |            49.724 |
| R-90 Dzwon (r90)                         | poisoner       |   0.017 |   1920.000 |             3.017 |            53.039 |
| R-90 Dzwon (r90)                         | ram            |   0.017 |   6000.000 |             3.017 |           165.746 |
| R-90 Dzwon (r90)                         | rocketeer      |   0.017 |   4200.000 |             3.017 |           116.022 |
| R-90 Dzwon (r90)                         | rozstrojony    |   0.017 |   2700.000 |             3.017 |            74.586 |
| R-90 Dzwon (r90)                         | sentinelMech   |   0.767 |    293.478 |             9.017 |           124.769 |
| R-90 Dzwon (r90)                         | shade          |   0.017 |   3000.000 |             3.017 |            82.873 |
| R-90 Dzwon (r90)                         | shieldDrone    |   0.017 |   1800.000 |             3.017 |            49.724 |
| R-90 Dzwon (r90)                         | shielder       |   0.017 |   5400.000 |             3.017 |           149.171 |
| R-90 Dzwon (r90)                         | shotgunner     |   0.017 |   3120.000 |             3.017 |            86.188 |
| R-90 Dzwon (r90)                         | signaler       |   0.017 |   2400.000 |             3.017 |            66.298 |
| R-90 Dzwon (r90)                         | sniper         |   0.017 |   2100.000 |             3.017 |            58.011 |
| R-90 Dzwon (r90)                         | spider         |   0.017 |   3300.000 |             3.017 |            91.160 |
| R-90 Dzwon (r90)                         | spotter        |   0.017 |   2280.000 |             3.017 |            62.983 |
| R-90 Dzwon (r90)                         | swarmNest      |   0.017 |   2520.000 |             3.017 |            69.613 |
| R-90 Dzwon (r90)                         | tunnelRat      |   0.017 |   1560.000 |             3.017 |            43.094 |
| R-90 Dzwon (r90)                         | turret         |   0.017 |   4200.000 |             3.017 |           116.022 |
| R-90 Dzwon (r90)                         | warden         |   0.017 |   2700.000 |             3.017 |            74.586 |
| Rewolwer (revolver)                      | absorber       |   0.017 |   3840.000 |             2.150 |           148.837 |
| Rewolwer (revolver)                      | assaulter      |   0.017 |   3600.000 |             2.150 |           139.535 |
| Rewolwer (revolver)                      | bastion        |   0.017 |   4200.000 |             2.150 |           162.791 |
| Rewolwer (revolver)                      | bladeDancer    |   0.017 |   2520.000 |             2.150 |            97.674 |
| Rewolwer (revolver)                      | blinker        |   0.017 |   2520.000 |             2.150 |            97.674 |
| Rewolwer (revolver)                      | bombDrone      |   0.017 |   1200.000 |             2.150 |            46.512 |
| Rewolwer (revolver)                      | bomber         |   0.017 |   2400.000 |             2.150 |            93.023 |
| Rewolwer (revolver)                      | broodMother    |   0.017 |   4800.000 |             2.150 |           186.047 |
| Rewolwer (revolver)                      | caller         |   0.017 |   2400.000 |             2.150 |            93.023 |
| Rewolwer (revolver)                      | carapace       |   0.550 |    218.182 |             4.817 |           124.567 |
| Rewolwer (revolver)                      | chainer        |   0.017 |   3720.000 |             2.150 |           144.186 |
| Rewolwer (revolver)                      | chimera        |   1.083 |    203.077 |             8.450 |           130.178 |
| Rewolwer (revolver)                      | colossus       |   0.017 |   5400.000 |             2.150 |           209.302 |
| Rewolwer (revolver)                      | crawler        |   0.017 |   1080.000 |             2.150 |            41.860 |
| Rewolwer (revolver)                      | crusher        |   0.017 |   5100.000 |             2.150 |           197.674 |
| Rewolwer (revolver)                      | drone          |   0.017 |   1080.000 |             2.150 |            41.860 |
| Rewolwer (revolver)                      | engineer       |   0.017 |   3300.000 |             2.150 |           127.907 |
| Rewolwer (revolver)                      | engineerTurret |   0.017 |   2400.000 |             2.150 |            93.023 |
| Rewolwer (revolver)                      | executor       |   1.083 |    203.077 |             8.450 |           130.178 |
| Rewolwer (revolver)                      | flamer         |   0.017 |   3600.000 |             2.150 |           139.535 |
| Rewolwer (revolver)                      | grenadier      |   0.017 |   3300.000 |             2.150 |           127.907 |
| Rewolwer (revolver)                      | gunner         |   0.017 |   2700.000 |             2.150 |           104.651 |
| Rewolwer (revolver)                      | hacker         |   0.017 |   1440.000 |             2.150 |            55.814 |
| Rewolwer (revolver)                      | heavyGunner    |   0.017 |   4800.000 |             2.150 |           186.047 |
| Rewolwer (revolver)                      | helixGuard     |   0.017 |   3900.000 |             2.150 |           151.163 |
| Rewolwer (revolver)                      | helixMedic     |   0.017 |   1920.000 |             2.150 |            74.419 |
| Rewolwer (revolver)                      | hunter         |   0.017 |   2880.000 |             2.150 |           111.628 |
| Rewolwer (revolver)                      | illusionist    |   0.017 |   3300.000 |             2.150 |           127.907 |
| Rewolwer (revolver)                      | jammer         |   0.017 |   3300.000 |             2.150 |           127.907 |
| Rewolwer (revolver)                      | laserTurret    |   0.017 |   4800.000 |             2.150 |           186.047 |
| Rewolwer (revolver)                      | leaper         |   0.017 |   2640.000 |             2.150 |           102.326 |
| Rewolwer (revolver)                      | minelayer      |   0.017 |   2520.000 |             2.150 |            97.674 |
| Rewolwer (revolver)                      | monk           |   0.017 |   2760.000 |             2.150 |           106.977 |
| Rewolwer (revolver)                      | mortarman      |   0.017 |   3000.000 |             2.150 |           116.279 |
| Rewolwer (revolver)                      | netter         |   0.017 |   2880.000 |             2.150 |           111.628 |
| Rewolwer (revolver)                      | pistolero      |   0.017 |   1800.000 |             2.150 |            69.767 |
| Rewolwer (revolver)                      | poisoner       |   0.017 |   1920.000 |             2.150 |            74.419 |
| Rewolwer (revolver)                      | ram            |   0.550 |    181.818 |             4.817 |           103.806 |
| Rewolwer (revolver)                      | rocketeer      |   0.017 |   4200.000 |             2.150 |           162.791 |
| Rewolwer (revolver)                      | rozstrojony    |   0.017 |   2700.000 |             2.150 |           104.651 |
| Rewolwer (revolver)                      | sentinelMech   |   1.083 |    207.692 |             8.450 |           133.136 |
| Rewolwer (revolver)                      | shade          |   0.017 |   3000.000 |             2.150 |           116.279 |
| Rewolwer (revolver)                      | shieldDrone    |   0.017 |   1800.000 |             2.150 |            69.767 |
| Rewolwer (revolver)                      | shielder       |   0.017 |   5400.000 |             2.150 |           209.302 |
| Rewolwer (revolver)                      | shotgunner     |   0.017 |   3120.000 |             2.150 |           120.930 |
| Rewolwer (revolver)                      | signaler       |   0.017 |   2400.000 |             2.150 |            93.023 |
| Rewolwer (revolver)                      | sniper         |   0.017 |   2100.000 |             2.150 |            81.395 |
| Rewolwer (revolver)                      | spider         |   0.017 |   3300.000 |             2.150 |           127.907 |
| Rewolwer (revolver)                      | spotter        |   0.017 |   2280.000 |             2.150 |            88.372 |
| Rewolwer (revolver)                      | swarmNest      |   0.017 |   2520.000 |             2.150 |            97.674 |
| Rewolwer (revolver)                      | tunnelRat      |   0.017 |   1560.000 |             2.150 |            60.465 |
| Rewolwer (revolver)                      | turret         |   0.017 |   4200.000 |             2.150 |           162.791 |
| Rewolwer (revolver)                      | warden         |   0.017 |   2700.000 |             2.150 |           104.651 |
| M417N (rifle)                            | absorber       |   0.317 |    202.105 |             1.917 |           166.957 |
| M417N (rifle)                            | assaulter      |   0.317 |    189.474 |             1.917 |           156.522 |
| M417N (rifle)                            | bastion        |   0.417 |    168.000 |             2.417 |           144.828 |
| M417N (rifle)                            | bladeDancer    |   0.217 |    193.846 |             1.417 |           148.235 |
| M417N (rifle)                            | blinker        |   0.217 |    193.846 |             1.417 |           148.235 |
| M417N (rifle)                            | bombDrone      |   0.117 |    171.429 |             0.917 |           109.091 |
| M417N (rifle)                            | bomber         |   0.217 |    184.615 |             1.417 |           141.176 |
| M417N (rifle)                            | broodMother    |   0.417 |    192.000 |             2.417 |           165.517 |
| M417N (rifle)                            | caller         |   0.217 |    184.615 |             1.417 |           141.176 |
| M417N (rifle)                            | carapace       |   0.717 |    167.442 |             5.317 |           112.853 |
| M417N (rifle)                            | chainer        |   0.317 |    195.789 |             1.917 |           161.739 |
| M417N (rifle)                            | chimera        |   1.317 |    167.089 |            11.117 |            98.951 |
| M417N (rifle)                            | colossus       |   0.517 |    174.194 |             2.917 |           154.286 |
| M417N (rifle)                            | crawler        |   0.117 |    154.286 |             0.917 |            98.182 |
| M417N (rifle)                            | crusher        |   0.517 |    164.516 |             2.917 |           145.714 |
| M417N (rifle)                            | drone          |   0.117 |    154.286 |             0.917 |            98.182 |
| M417N (rifle)                            | engineer       |   0.317 |    173.684 |             1.917 |           143.478 |
| M417N (rifle)                            | engineerTurret |   0.217 |    184.615 |             1.417 |           141.176 |
| M417N (rifle)                            | executor       |   1.317 |    167.089 |            11.117 |            98.951 |
| M417N (rifle)                            | flamer         |   0.317 |    189.474 |             1.917 |           156.522 |
| M417N (rifle)                            | grenadier      |   0.317 |    173.684 |             1.917 |           143.478 |
| M417N (rifle)                            | gunner         |   0.217 |    207.692 |             1.417 |           158.824 |
| M417N (rifle)                            | hacker         |   0.117 |    205.714 |             0.917 |           130.909 |
| M417N (rifle)                            | heavyGunner    |   0.417 |    192.000 |             2.417 |           165.517 |
| M417N (rifle)                            | helixGuard     |   0.317 |    205.263 |             1.917 |           169.565 |
| M417N (rifle)                            | helixMedic     |   0.117 |    274.286 |             0.917 |           174.545 |
| M417N (rifle)                            | hunter         |   0.217 |    221.538 |             1.417 |           169.412 |
| M417N (rifle)                            | illusionist    |   0.317 |    173.684 |             1.917 |           143.478 |
| M417N (rifle)                            | jammer         |   0.317 |    173.684 |             1.917 |           143.478 |
| M417N (rifle)                            | laserTurret    |   0.417 |    192.000 |             2.417 |           165.517 |
| M417N (rifle)                            | leaper         |   0.217 |    203.077 |             1.417 |           155.294 |
| M417N (rifle)                            | minelayer      |   0.217 |    193.846 |             1.417 |           148.235 |
| M417N (rifle)                            | monk           |   0.217 |    212.308 |             1.417 |           162.353 |
| M417N (rifle)                            | mortarman      |   0.217 |    230.769 |             1.417 |           176.471 |
| M417N (rifle)                            | netter         |   0.217 |    221.538 |             1.417 |           169.412 |
| M417N (rifle)                            | pistolero      |   0.117 |    257.143 |             0.917 |           163.636 |
| M417N (rifle)                            | poisoner       |   0.117 |    274.286 |             0.917 |           174.545 |
| M417N (rifle)                            | ram            |   0.517 |    193.548 |             2.917 |           171.429 |
| M417N (rifle)                            | rocketeer      |   0.417 |    168.000 |             2.417 |           144.828 |
| M417N (rifle)                            | rozstrojony    |   0.217 |    207.692 |             1.417 |           158.824 |
| M417N (rifle)                            | sentinelMech   |   1.317 |    170.886 |            11.117 |           101.199 |
| M417N (rifle)                            | shade          |   0.217 |    230.769 |             1.417 |           176.471 |
| M417N (rifle)                            | shieldDrone    |   0.117 |    257.143 |             0.917 |           163.636 |
| M417N (rifle)                            | shielder       |   0.517 |    174.194 |             2.917 |           154.286 |
| M417N (rifle)                            | shotgunner     |   0.317 |    164.211 |             1.917 |           135.652 |
| M417N (rifle)                            | signaler       |   0.217 |    184.615 |             1.417 |           141.176 |
| M417N (rifle)                            | sniper         |   0.217 |    161.538 |             1.417 |           123.529 |
| M417N (rifle)                            | spider         |   0.317 |    173.684 |             1.917 |           143.478 |
| M417N (rifle)                            | spotter        |   0.217 |    175.385 |             1.417 |           134.118 |
| M417N (rifle)                            | swarmNest      |   0.217 |    193.846 |             1.417 |           148.235 |
| M417N (rifle)                            | tunnelRat      |   0.117 |    222.857 |             0.917 |           141.818 |
| M417N (rifle)                            | turret         |   0.417 |    168.000 |             2.417 |           144.828 |
| M417N (rifle)                            | warden         |   0.217 |    207.692 |             1.417 |           158.824 |
| SCAR-X (scarX)                           | absorber       |   0.283 |    225.882 |             1.883 |           169.912 |
| SCAR-X (scarX)                           | assaulter      |   0.283 |    211.765 |             1.883 |           159.292 |
| SCAR-X (scarX)                           | bastion        |   0.283 |    247.059 |             1.883 |           185.841 |
| SCAR-X (scarX)                           | bladeDancer    |   0.150 |    280.000 |             1.217 |           172.603 |
| SCAR-X (scarX)                           | blinker        |   0.150 |    280.000 |             1.217 |           172.603 |
| SCAR-X (scarX)                           | bombDrone      |   0.017 |   1200.000 |             0.550 |           181.818 |
| SCAR-X (scarX)                           | bomber         |   0.150 |    266.667 |             1.217 |           164.384 |
| SCAR-X (scarX)                           | broodMother    |   0.417 |    192.000 |             2.550 |           156.863 |
| SCAR-X (scarX)                           | caller         |   0.150 |    266.667 |             1.217 |           164.384 |
| SCAR-X (scarX)                           | carapace       |   0.550 |    218.182 |             4.583 |           130.909 |
| SCAR-X (scarX)                           | chainer        |   0.283 |    218.824 |             1.883 |           164.602 |
| SCAR-X (scarX)                           | chimera        |   1.083 |    203.077 |             9.983 |           110.184 |
| SCAR-X (scarX)                           | colossus       |   0.417 |    216.000 |             2.550 |           176.471 |
| SCAR-X (scarX)                           | crawler        |   0.017 |   1080.000 |             0.550 |           163.636 |
| SCAR-X (scarX)                           | crusher        |   0.417 |    204.000 |             2.550 |           166.667 |
| SCAR-X (scarX)                           | drone          |   0.017 |   1080.000 |             0.550 |           163.636 |
| SCAR-X (scarX)                           | engineer       |   0.283 |    194.118 |             1.883 |           146.018 |
| SCAR-X (scarX)                           | engineerTurret |   0.150 |    266.667 |             1.217 |           164.384 |
| SCAR-X (scarX)                           | executor       |   1.083 |    203.077 |             9.983 |           110.184 |
| SCAR-X (scarX)                           | flamer         |   0.283 |    211.765 |             1.883 |           159.292 |
| SCAR-X (scarX)                           | grenadier      |   0.283 |    194.118 |             1.883 |           146.018 |
| SCAR-X (scarX)                           | gunner         |   0.150 |    300.000 |             1.217 |           184.932 |
| SCAR-X (scarX)                           | hacker         |   0.017 |   1440.000 |             0.550 |           218.182 |
| SCAR-X (scarX)                           | heavyGunner    |   0.417 |    192.000 |             2.550 |           156.863 |
| SCAR-X (scarX)                           | helixGuard     |   0.283 |    229.412 |             1.883 |           172.566 |
| SCAR-X (scarX)                           | helixMedic     |   0.150 |    213.333 |             1.217 |           131.507 |
| SCAR-X (scarX)                           | hunter         |   0.150 |    320.000 |             1.217 |           197.260 |
| SCAR-X (scarX)                           | illusionist    |   0.283 |    194.118 |             1.883 |           146.018 |
| SCAR-X (scarX)                           | jammer         |   0.283 |    194.118 |             1.883 |           146.018 |
| SCAR-X (scarX)                           | laserTurret    |   0.417 |    192.000 |             2.550 |           156.863 |
| SCAR-X (scarX)                           | leaper         |   0.150 |    293.333 |             1.217 |           180.822 |
| SCAR-X (scarX)                           | minelayer      |   0.150 |    280.000 |             1.217 |           172.603 |
| SCAR-X (scarX)                           | monk           |   0.150 |    306.667 |             1.217 |           189.041 |
| SCAR-X (scarX)                           | mortarman      |   0.150 |    333.333 |             1.217 |           205.479 |
| SCAR-X (scarX)                           | netter         |   0.150 |    320.000 |             1.217 |           197.260 |
| SCAR-X (scarX)                           | pistolero      |   0.150 |    200.000 |             1.217 |           123.288 |
| SCAR-X (scarX)                           | poisoner       |   0.150 |    213.333 |             1.217 |           131.507 |
| SCAR-X (scarX)                           | ram            |   0.417 |    240.000 |             2.550 |           196.078 |
| SCAR-X (scarX)                           | rocketeer      |   0.283 |    247.059 |             1.883 |           185.841 |
| SCAR-X (scarX)                           | rozstrojony    |   0.150 |    300.000 |             1.217 |           184.932 |
| SCAR-X (scarX)                           | sentinelMech   |   1.083 |    207.692 |             9.983 |           112.688 |
| SCAR-X (scarX)                           | shade          |   0.150 |    333.333 |             1.217 |           205.479 |
| SCAR-X (scarX)                           | shieldDrone    |   0.150 |    200.000 |             1.217 |           123.288 |
| SCAR-X (scarX)                           | shielder       |   0.417 |    216.000 |             2.550 |           176.471 |
| SCAR-X (scarX)                           | shotgunner     |   0.283 |    183.529 |             1.883 |           138.053 |
| SCAR-X (scarX)                           | signaler       |   0.150 |    266.667 |             1.217 |           164.384 |
| SCAR-X (scarX)                           | sniper         |   0.150 |    233.333 |             1.217 |           143.836 |
| SCAR-X (scarX)                           | spider         |   0.283 |    194.118 |             1.883 |           146.018 |
| SCAR-X (scarX)                           | spotter        |   0.150 |    253.333 |             1.217 |           156.164 |
| SCAR-X (scarX)                           | swarmNest      |   0.150 |    280.000 |             1.217 |           172.603 |
| SCAR-X (scarX)                           | tunnelRat      |   0.150 |    173.333 |             1.217 |           106.849 |
| SCAR-X (scarX)                           | turret         |   0.283 |    247.059 |             1.883 |           185.841 |
| SCAR-X (scarX)                           | warden         |   0.150 |    300.000 |             1.217 |           184.932 |
| Rozpraszacz (scatter)                    | absorber       |   0.017 |   3840.000 |             2.683 |           119.255 |
| Rozpraszacz (scatter)                    | assaulter      |   0.017 |   3600.000 |             2.683 |           111.801 |
| Rozpraszacz (scatter)                    | bastion        |   0.017 |   4200.000 |             2.683 |           130.435 |
| Rozpraszacz (scatter)                    | bladeDancer    |   0.017 |   2520.000 |             2.683 |            78.261 |
| Rozpraszacz (scatter)                    | blinker        |   0.017 |   2520.000 |             2.683 |            78.261 |
| Rozpraszacz (scatter)                    | bombDrone      |   0.017 |   1200.000 |             2.683 |            37.267 |
| Rozpraszacz (scatter)                    | bomber         |   0.017 |   2400.000 |             2.683 |            74.534 |
| Rozpraszacz (scatter)                    | broodMother    |   0.017 |   4800.000 |             2.683 |           149.068 |
| Rozpraszacz (scatter)                    | caller         |   0.017 |   2400.000 |             2.683 |            74.534 |
| Rozpraszacz (scatter)                    | carapace       |   0.683 |    175.610 |             6.850 |            87.591 |
| Rozpraszacz (scatter)                    | chainer        |   0.017 |   3720.000 |             2.683 |           115.528 |
| Rozpraszacz (scatter)                    | chimera        |   1.350 |    162.963 |            11.017 |            99.849 |
| Rozpraszacz (scatter)                    | colossus       |   0.683 |    131.707 |             6.850 |            65.693 |
| Rozpraszacz (scatter)                    | crawler        |   0.017 |   1080.000 |             2.683 |            33.540 |
| Rozpraszacz (scatter)                    | crusher        |   0.683 |    124.390 |             6.850 |            62.044 |
| Rozpraszacz (scatter)                    | drone          |   0.017 |   1080.000 |             2.683 |            33.540 |
| Rozpraszacz (scatter)                    | engineer       |   0.017 |   3300.000 |             2.683 |           102.484 |
| Rozpraszacz (scatter)                    | engineerTurret |   0.017 |   2400.000 |             2.683 |            74.534 |
| Rozpraszacz (scatter)                    | executor       |   1.350 |    162.963 |            11.017 |            99.849 |
| Rozpraszacz (scatter)                    | flamer         |   0.017 |   3600.000 |             2.683 |           111.801 |
| Rozpraszacz (scatter)                    | grenadier      |   0.017 |   3300.000 |             2.683 |           102.484 |
| Rozpraszacz (scatter)                    | gunner         |   0.017 |   2700.000 |             2.683 |            83.851 |
| Rozpraszacz (scatter)                    | hacker         |   0.017 |   1440.000 |             2.683 |            44.720 |
| Rozpraszacz (scatter)                    | heavyGunner    |   0.017 |   4800.000 |             2.683 |           149.068 |
| Rozpraszacz (scatter)                    | helixGuard     |   0.017 |   3900.000 |             2.683 |           121.118 |
| Rozpraszacz (scatter)                    | helixMedic     |   0.017 |   1920.000 |             2.683 |            59.627 |
| Rozpraszacz (scatter)                    | hunter         |   0.017 |   2880.000 |             2.683 |            89.441 |
| Rozpraszacz (scatter)                    | illusionist    |   0.017 |   3300.000 |             2.683 |           102.484 |
| Rozpraszacz (scatter)                    | jammer         |   0.017 |   3300.000 |             2.683 |           102.484 |
| Rozpraszacz (scatter)                    | laserTurret    |   0.017 |   4800.000 |             2.683 |           149.068 |
| Rozpraszacz (scatter)                    | leaper         |   0.017 |   2640.000 |             2.683 |            81.988 |
| Rozpraszacz (scatter)                    | minelayer      |   0.017 |   2520.000 |             2.683 |            78.261 |
| Rozpraszacz (scatter)                    | monk           |   0.017 |   2760.000 |             2.683 |            85.714 |
| Rozpraszacz (scatter)                    | mortarman      |   0.017 |   3000.000 |             2.683 |            93.168 |
| Rozpraszacz (scatter)                    | netter         |   0.017 |   2880.000 |             2.683 |            89.441 |
| Rozpraszacz (scatter)                    | pistolero      |   0.017 |   1800.000 |             2.683 |            55.901 |
| Rozpraszacz (scatter)                    | poisoner       |   0.017 |   1920.000 |             2.683 |            59.627 |
| Rozpraszacz (scatter)                    | ram            |   0.683 |    146.341 |             6.850 |            72.993 |
| Rozpraszacz (scatter)                    | rocketeer      |   0.017 |   4200.000 |             2.683 |           130.435 |
| Rozpraszacz (scatter)                    | rozstrojony    |   0.017 |   2700.000 |             2.683 |            83.851 |
| Rozpraszacz (scatter)                    | sentinelMech   |   1.350 |    166.667 |            11.017 |           102.118 |
| Rozpraszacz (scatter)                    | shade          |   0.017 |   3000.000 |             2.683 |            93.168 |
| Rozpraszacz (scatter)                    | shieldDrone    |   0.017 |   1800.000 |             2.683 |            55.901 |
| Rozpraszacz (scatter)                    | shielder       |   0.683 |    131.707 |             6.850 |            65.693 |
| Rozpraszacz (scatter)                    | shotgunner     |   0.017 |   3120.000 |             2.683 |            96.894 |
| Rozpraszacz (scatter)                    | signaler       |   0.017 |   2400.000 |             2.683 |            74.534 |
| Rozpraszacz (scatter)                    | sniper         |   0.017 |   2100.000 |             2.683 |            65.217 |
| Rozpraszacz (scatter)                    | spider         |   0.017 |   3300.000 |             2.683 |           102.484 |
| Rozpraszacz (scatter)                    | spotter        |   0.017 |   2280.000 |             2.683 |            70.807 |
| Rozpraszacz (scatter)                    | swarmNest      |   0.017 |   2520.000 |             2.683 |            78.261 |
| Rozpraszacz (scatter)                    | tunnelRat      |   0.017 |   1560.000 |             2.683 |            48.447 |
| Rozpraszacz (scatter)                    | turret         |   0.017 |   4200.000 |             2.683 |           130.435 |
| Rozpraszacz (scatter)                    | warden         |   0.017 |   2700.000 |             2.683 |            83.851 |
| SG-8 Zawieja (sg8)                       | absorber       |   0.333 |    192.000 |             2.867 |           111.628 |
| SG-8 Zawieja (sg8)                       | assaulter      |   0.333 |    180.000 |             2.867 |           104.651 |
| SG-8 Zawieja (sg8)                       | bastion        |   0.333 |    210.000 |             2.867 |           122.093 |
| SG-8 Zawieja (sg8)                       | bladeDancer    |   0.017 |   2520.000 |             1.283 |           163.636 |
| SG-8 Zawieja (sg8)                       | blinker        |   0.017 |   2520.000 |             1.283 |           163.636 |
| SG-8 Zawieja (sg8)                       | bombDrone      |   0.017 |   1200.000 |             1.283 |            77.922 |
| SG-8 Zawieja (sg8)                       | bomber         |   0.017 |   2400.000 |             1.283 |           155.844 |
| SG-8 Zawieja (sg8)                       | broodMother    |   0.333 |    240.000 |             2.867 |           139.535 |
| SG-8 Zawieja (sg8)                       | caller         |   0.017 |   2400.000 |             1.283 |           155.844 |
| SG-8 Zawieja (sg8)                       | carapace       |   0.650 |    184.615 |             5.633 |           106.509 |
| SG-8 Zawieja (sg8)                       | chainer        |   0.333 |    186.000 |             2.867 |           108.140 |
| SG-8 Zawieja (sg8)                       | chimera        |   1.283 |    171.429 |             9.983 |           110.184 |
| SG-8 Zawieja (sg8)                       | colossus       |   0.333 |    270.000 |             2.867 |           156.977 |
| SG-8 Zawieja (sg8)                       | crawler        |   0.017 |   1080.000 |             1.283 |            70.130 |
| SG-8 Zawieja (sg8)                       | crusher        |   0.333 |    255.000 |             2.867 |           148.256 |
| SG-8 Zawieja (sg8)                       | drone          |   0.017 |   1080.000 |             1.283 |            70.130 |
| SG-8 Zawieja (sg8)                       | engineer       |   0.333 |    165.000 |             2.867 |            95.930 |
| SG-8 Zawieja (sg8)                       | engineerTurret |   0.017 |   2400.000 |             1.283 |           155.844 |
| SG-8 Zawieja (sg8)                       | executor       |   1.283 |    171.429 |             9.983 |           110.184 |
| SG-8 Zawieja (sg8)                       | flamer         |   0.333 |    180.000 |             2.867 |           104.651 |
| SG-8 Zawieja (sg8)                       | grenadier      |   0.333 |    165.000 |             2.867 |            95.930 |
| SG-8 Zawieja (sg8)                       | gunner         |   0.017 |   2700.000 |             1.283 |           175.325 |
| SG-8 Zawieja (sg8)                       | hacker         |   0.017 |   1440.000 |             1.283 |            93.506 |
| SG-8 Zawieja (sg8)                       | heavyGunner    |   0.333 |    240.000 |             2.867 |           139.535 |
| SG-8 Zawieja (sg8)                       | helixGuard     |   0.333 |    195.000 |             2.867 |           113.372 |
| SG-8 Zawieja (sg8)                       | helixMedic     |   0.017 |   1920.000 |             1.283 |           124.675 |
| SG-8 Zawieja (sg8)                       | hunter         |   0.017 |   2880.000 |             1.283 |           187.013 |
| SG-8 Zawieja (sg8)                       | illusionist    |   0.333 |    165.000 |             2.867 |            95.930 |
| SG-8 Zawieja (sg8)                       | jammer         |   0.333 |    165.000 |             2.867 |            95.930 |
| SG-8 Zawieja (sg8)                       | laserTurret    |   0.333 |    240.000 |             2.867 |           139.535 |
| SG-8 Zawieja (sg8)                       | leaper         |   0.017 |   2640.000 |             1.283 |           171.429 |
| SG-8 Zawieja (sg8)                       | minelayer      |   0.017 |   2520.000 |             1.283 |           163.636 |
| SG-8 Zawieja (sg8)                       | monk           |   0.017 |   2760.000 |             1.283 |           179.221 |
| SG-8 Zawieja (sg8)                       | mortarman      |   0.017 |   3000.000 |             1.283 |           194.805 |
| SG-8 Zawieja (sg8)                       | netter         |   0.017 |   2880.000 |             1.283 |           187.013 |
| SG-8 Zawieja (sg8)                       | pistolero      |   0.017 |   1800.000 |             1.283 |           116.883 |
| SG-8 Zawieja (sg8)                       | poisoner       |   0.017 |   1920.000 |             1.283 |           124.675 |
| SG-8 Zawieja (sg8)                       | ram            |   0.333 |    300.000 |             2.867 |           174.419 |
| SG-8 Zawieja (sg8)                       | rocketeer      |   0.333 |    210.000 |             2.867 |           122.093 |
| SG-8 Zawieja (sg8)                       | rozstrojony    |   0.017 |   2700.000 |             1.283 |           175.325 |
| SG-8 Zawieja (sg8)                       | sentinelMech   |   1.283 |    175.325 |             9.983 |           112.688 |
| SG-8 Zawieja (sg8)                       | shade          |   0.017 |   3000.000 |             1.283 |           194.805 |
| SG-8 Zawieja (sg8)                       | shieldDrone    |   0.017 |   1800.000 |             1.283 |           116.883 |
| SG-8 Zawieja (sg8)                       | shielder       |   0.333 |    270.000 |             2.867 |           156.977 |
| SG-8 Zawieja (sg8)                       | shotgunner     |   0.017 |   3120.000 |             1.283 |           202.597 |
| SG-8 Zawieja (sg8)                       | signaler       |   0.017 |   2400.000 |             1.283 |           155.844 |
| SG-8 Zawieja (sg8)                       | sniper         |   0.017 |   2100.000 |             1.283 |           136.364 |
| SG-8 Zawieja (sg8)                       | spider         |   0.333 |    165.000 |             2.867 |            95.930 |
| SG-8 Zawieja (sg8)                       | spotter        |   0.017 |   2280.000 |             1.283 |           148.052 |
| SG-8 Zawieja (sg8)                       | swarmNest      |   0.017 |   2520.000 |             1.283 |           163.636 |
| SG-8 Zawieja (sg8)                       | tunnelRat      |   0.017 |   1560.000 |             1.283 |           101.299 |
| SG-8 Zawieja (sg8)                       | turret         |   0.333 |    210.000 |             2.867 |           122.093 |
| SG-8 Zawieja (sg8)                       | warden         |   0.017 |   2700.000 |             1.283 |           175.325 |
| Pistolet maszynowy (smg)                 | absorber       |   0.483 |    132.414 |             5.483 |            58.359 |
| Pistolet maszynowy (smg)                 | assaulter      |   0.483 |    124.138 |             5.483 |            54.711 |
| Pistolet maszynowy (smg)                 | bastion        |   0.550 |    127.273 |             7.250 |            48.276 |
| Pistolet maszynowy (smg)                 | bladeDancer    |   0.350 |    120.000 |             3.383 |            62.069 |
| Pistolet maszynowy (smg)                 | blinker        |   0.350 |    120.000 |             3.383 |            62.069 |
| Pistolet maszynowy (smg)                 | bombDrone      |   0.150 |    133.333 |             0.950 |           105.263 |
| Pistolet maszynowy (smg)                 | bomber         |   0.283 |    141.176 |             3.050 |            65.574 |
| Pistolet maszynowy (smg)                 | broodMother    |   0.617 |    129.730 |             7.583 |            52.747 |
| Pistolet maszynowy (smg)                 | caller         |   0.283 |    141.176 |             3.050 |            65.574 |
| Pistolet maszynowy (smg)                 | carapace       |   0.950 |    126.316 |            13.550 |            44.280 |
| Pistolet maszynowy (smg)                 | chainer        |   0.483 |    128.276 |             5.483 |            56.535 |
| Pistolet maszynowy (smg)                 | chimera        |   3.250 |     67.692 |            25.050 |            43.912 |
| Pistolet maszynowy (smg)                 | colossus       |   0.750 |    120.000 |             9.683 |            46.472 |
| Pistolet maszynowy (smg)                 | crawler        |   0.150 |    120.000 |             0.950 |            94.737 |
| Pistolet maszynowy (smg)                 | crusher        |   0.683 |    124.390 |             9.350 |            45.455 |
| Pistolet maszynowy (smg)                 | drone          |   0.150 |    120.000 |             0.950 |            94.737 |
| Pistolet maszynowy (smg)                 | engineer       |   0.417 |    132.000 |             5.150 |            53.398 |
| Pistolet maszynowy (smg)                 | engineerTurret |   0.283 |    141.176 |             3.050 |            65.574 |
| Pistolet maszynowy (smg)                 | executor       |   3.250 |     67.692 |            25.050 |            43.912 |
| Pistolet maszynowy (smg)                 | flamer         |   0.483 |    124.138 |             5.483 |            54.711 |
| Pistolet maszynowy (smg)                 | grenadier      |   0.417 |    132.000 |             5.150 |            53.398 |
| Pistolet maszynowy (smg)                 | gunner         |   0.350 |    128.571 |             3.383 |            66.502 |
| Pistolet maszynowy (smg)                 | hacker         |   0.150 |    160.000 |             0.950 |           126.316 |
| Pistolet maszynowy (smg)                 | heavyGunner    |   0.617 |    129.730 |             7.583 |            52.747 |
| Pistolet maszynowy (smg)                 | helixGuard     |   0.550 |    118.182 |             7.250 |            44.828 |
| Pistolet maszynowy (smg)                 | helixMedic     |   0.217 |    147.692 |             2.717 |            58.896 |
| Pistolet maszynowy (smg)                 | hunter         |   0.350 |    137.143 |             3.383 |            70.936 |
| Pistolet maszynowy (smg)                 | illusionist    |   0.417 |    132.000 |             5.150 |            53.398 |
| Pistolet maszynowy (smg)                 | jammer         |   0.417 |    132.000 |             5.150 |            53.398 |
| Pistolet maszynowy (smg)                 | laserTurret    |   0.617 |    129.730 |             7.583 |            52.747 |
| Pistolet maszynowy (smg)                 | leaper         |   0.350 |    125.714 |             3.383 |            65.025 |
| Pistolet maszynowy (smg)                 | minelayer      |   0.350 |    120.000 |             3.383 |            62.069 |
| Pistolet maszynowy (smg)                 | monk           |   0.350 |    131.429 |             3.383 |            67.980 |
| Pistolet maszynowy (smg)                 | mortarman      |   0.417 |    120.000 |             5.150 |            48.544 |
| Pistolet maszynowy (smg)                 | netter         |   0.350 |    137.143 |             3.383 |            70.936 |
| Pistolet maszynowy (smg)                 | pistolero      |   0.217 |    138.462 |             2.717 |            55.215 |
| Pistolet maszynowy (smg)                 | poisoner       |   0.217 |    147.692 |             2.717 |            58.896 |
| Pistolet maszynowy (smg)                 | ram            |   0.817 |    122.449 |            11.450 |            43.668 |
| Pistolet maszynowy (smg)                 | rocketeer      |   0.550 |    127.273 |             7.250 |            48.276 |
| Pistolet maszynowy (smg)                 | rozstrojony    |   0.350 |    128.571 |             3.383 |            66.502 |
| Pistolet maszynowy (smg)                 | sentinelMech   |   3.317 |     67.839 |            26.817 |            41.952 |
| Pistolet maszynowy (smg)                 | shade          |   0.417 |    120.000 |             5.150 |            48.544 |
| Pistolet maszynowy (smg)                 | shieldDrone    |   0.217 |    138.462 |             2.717 |            55.215 |
| Pistolet maszynowy (smg)                 | shielder       |   0.750 |    120.000 |             9.683 |            46.472 |
| Pistolet maszynowy (smg)                 | shotgunner     |   0.417 |    124.800 |             5.150 |            50.485 |
| Pistolet maszynowy (smg)                 | signaler       |   0.283 |    141.176 |             3.050 |            65.574 |
| Pistolet maszynowy (smg)                 | sniper         |   0.283 |    123.529 |             3.050 |            57.377 |
| Pistolet maszynowy (smg)                 | spider         |   0.417 |    132.000 |             5.150 |            53.398 |
| Pistolet maszynowy (smg)                 | spotter        |   0.283 |    134.118 |             3.050 |            62.295 |
| Pistolet maszynowy (smg)                 | swarmNest      |   0.350 |    120.000 |             3.383 |            62.069 |
| Pistolet maszynowy (smg)                 | tunnelRat      |   0.217 |    120.000 |             2.717 |            47.853 |
| Pistolet maszynowy (smg)                 | turret         |   0.550 |    127.273 |             7.250 |            48.276 |
| Pistolet maszynowy (smg)                 | warden         |   0.350 |    128.571 |             3.383 |            66.502 |
| Snajperka (sniper)                       | absorber       |   0.017 |   3840.000 |             5.017 |            63.787 |
| Snajperka (sniper)                       | assaulter      |   0.017 |   3600.000 |             5.017 |            59.801 |
| Snajperka (sniper)                       | bastion        |   0.017 |   4200.000 |             5.017 |            69.767 |
| Snajperka (sniper)                       | bladeDancer    |   0.017 |   2520.000 |             5.017 |            41.860 |
| Snajperka (sniper)                       | blinker        |   0.017 |   2520.000 |             5.017 |            41.860 |
| Snajperka (sniper)                       | bombDrone      |   0.017 |   1200.000 |             5.017 |            19.934 |
| Snajperka (sniper)                       | bomber         |   0.017 |   2400.000 |             5.017 |            39.867 |
| Snajperka (sniper)                       | broodMother    |   0.017 |   4800.000 |             5.017 |            79.734 |
| Snajperka (sniper)                       | caller         |   0.017 |   2400.000 |             5.017 |            39.867 |
| Snajperka (sniper)                       | carapace       |   0.017 |   7200.000 |             5.017 |           119.601 |
| Snajperka (sniper)                       | chainer        |   0.017 |   3720.000 |             5.017 |            61.794 |
| Snajperka (sniper)                       | chimera        |   1.267 |    173.684 |            11.267 |            97.633 |
| Snajperka (sniper)                       | colossus       |   0.017 |   5400.000 |             5.017 |            89.701 |
| Snajperka (sniper)                       | crawler        |   0.017 |   1080.000 |             5.017 |            17.940 |
| Snajperka (sniper)                       | crusher        |   0.017 |   5100.000 |             5.017 |            84.718 |
| Snajperka (sniper)                       | drone          |   0.017 |   1080.000 |             5.017 |            17.940 |
| Snajperka (sniper)                       | engineer       |   0.017 |   3300.000 |             5.017 |            54.817 |
| Snajperka (sniper)                       | engineerTurret |   0.017 |   2400.000 |             5.017 |            39.867 |
| Snajperka (sniper)                       | executor       |   1.267 |    173.684 |            11.267 |            97.633 |
| Snajperka (sniper)                       | flamer         |   0.017 |   3600.000 |             5.017 |            59.801 |
| Snajperka (sniper)                       | grenadier      |   0.017 |   3300.000 |             5.017 |            54.817 |
| Snajperka (sniper)                       | gunner         |   0.017 |   2700.000 |             5.017 |            44.850 |
| Snajperka (sniper)                       | hacker         |   0.017 |   1440.000 |             5.017 |            23.920 |
| Snajperka (sniper)                       | heavyGunner    |   0.017 |   4800.000 |             5.017 |            79.734 |
| Snajperka (sniper)                       | helixGuard     |   0.017 |   3900.000 |             5.017 |            64.784 |
| Snajperka (sniper)                       | helixMedic     |   0.017 |   1920.000 |             5.017 |            31.894 |
| Snajperka (sniper)                       | hunter         |   0.017 |   2880.000 |             5.017 |            47.841 |
| Snajperka (sniper)                       | illusionist    |   0.017 |   3300.000 |             5.017 |            54.817 |
| Snajperka (sniper)                       | jammer         |   0.017 |   3300.000 |             5.017 |            54.817 |
| Snajperka (sniper)                       | laserTurret    |   0.017 |   4800.000 |             5.017 |            79.734 |
| Snajperka (sniper)                       | leaper         |   0.017 |   2640.000 |             5.017 |            43.854 |
| Snajperka (sniper)                       | minelayer      |   0.017 |   2520.000 |             5.017 |            41.860 |
| Snajperka (sniper)                       | monk           |   0.017 |   2760.000 |             5.017 |            45.847 |
| Snajperka (sniper)                       | mortarman      |   0.017 |   3000.000 |             5.017 |            49.834 |
| Snajperka (sniper)                       | netter         |   0.017 |   2880.000 |             5.017 |            47.841 |
| Snajperka (sniper)                       | pistolero      |   0.017 |   1800.000 |             5.017 |            29.900 |
| Snajperka (sniper)                       | poisoner       |   0.017 |   1920.000 |             5.017 |            31.894 |
| Snajperka (sniper)                       | ram            |   0.017 |   6000.000 |             5.017 |            99.668 |
| Snajperka (sniper)                       | rocketeer      |   0.017 |   4200.000 |             5.017 |            69.767 |
| Snajperka (sniper)                       | rozstrojony    |   0.017 |   2700.000 |             5.017 |            44.850 |
| Snajperka (sniper)                       | sentinelMech   |   1.267 |    177.632 |            11.267 |            99.852 |
| Snajperka (sniper)                       | shade          |   0.017 |   3000.000 |             5.017 |            49.834 |
| Snajperka (sniper)                       | shieldDrone    |   0.017 |   1800.000 |             5.017 |            29.900 |
| Snajperka (sniper)                       | shielder       |   0.017 |   5400.000 |             5.017 |            89.701 |
| Snajperka (sniper)                       | shotgunner     |   0.017 |   3120.000 |             5.017 |            51.827 |
| Snajperka (sniper)                       | signaler       |   0.017 |   2400.000 |             5.017 |            39.867 |
| Snajperka (sniper)                       | sniper         |   0.017 |   2100.000 |             5.017 |            34.884 |
| Snajperka (sniper)                       | spider         |   0.017 |   3300.000 |             5.017 |            54.817 |
| Snajperka (sniper)                       | spotter        |   0.017 |   2280.000 |             5.017 |            37.874 |
| Snajperka (sniper)                       | swarmNest      |   0.017 |   2520.000 |             5.017 |            41.860 |
| Snajperka (sniper)                       | tunnelRat      |   0.017 |   1560.000 |             5.017 |            25.914 |
| Snajperka (sniper)                       | turret         |   0.017 |   4200.000 |             5.017 |            69.767 |
| Snajperka (sniper)                       | warden         |   0.017 |   2700.000 |             5.017 |            44.850 |
| SVD-30 (svd30)                           | absorber       |   0.300 |    213.333 |             2.567 |           124.675 |
| SVD-30 (svd30)                           | assaulter      |   0.300 |    200.000 |             2.567 |           116.883 |
| SVD-30 (svd30)                           | bastion        |   0.300 |    233.333 |             2.567 |           136.364 |
| SVD-30 (svd30)                           | bladeDancer    |   0.017 |   2520.000 |             1.150 |           182.609 |
| SVD-30 (svd30)                           | blinker        |   0.017 |   2520.000 |             1.150 |           182.609 |
| SVD-30 (svd30)                           | bombDrone      |   0.017 |   1200.000 |             1.150 |            86.957 |
| SVD-30 (svd30)                           | bomber         |   0.017 |   2400.000 |             1.150 |           173.913 |
| SVD-30 (svd30)                           | broodMother    |   0.300 |    266.667 |             2.567 |           155.844 |
| SVD-30 (svd30)                           | caller         |   0.017 |   2400.000 |             1.150 |           173.913 |
| SVD-30 (svd30)                           | carapace       |   0.583 |    205.714 |             5.200 |           115.385 |
| SVD-30 (svd30)                           | chainer        |   0.300 |    206.667 |             2.567 |           120.779 |
| SVD-30 (svd30)                           | chimera        |   1.150 |    191.304 |            10.467 |           105.096 |
| SVD-30 (svd30)                           | colossus       |   0.300 |    300.000 |             2.567 |           175.325 |
| SVD-30 (svd30)                           | crawler        |   0.017 |   1080.000 |             1.150 |            78.261 |
| SVD-30 (svd30)                           | crusher        |   0.300 |    283.333 |             2.567 |           165.584 |
| SVD-30 (svd30)                           | drone          |   0.017 |   1080.000 |             1.150 |            78.261 |
| SVD-30 (svd30)                           | engineer       |   0.300 |    183.333 |             2.567 |           107.143 |
| SVD-30 (svd30)                           | engineerTurret |   0.017 |   2400.000 |             1.150 |           173.913 |
| SVD-30 (svd30)                           | executor       |   1.150 |    191.304 |            10.467 |           105.096 |
| SVD-30 (svd30)                           | flamer         |   0.300 |    200.000 |             2.567 |           116.883 |
| SVD-30 (svd30)                           | grenadier      |   0.300 |    183.333 |             2.567 |           107.143 |
| SVD-30 (svd30)                           | gunner         |   0.017 |   2700.000 |             1.150 |           195.652 |
| SVD-30 (svd30)                           | hacker         |   0.017 |   1440.000 |             1.150 |           104.348 |
| SVD-30 (svd30)                           | heavyGunner    |   0.300 |    266.667 |             2.567 |           155.844 |
| SVD-30 (svd30)                           | helixGuard     |   0.300 |    216.667 |             2.567 |           126.623 |
| SVD-30 (svd30)                           | helixMedic     |   0.017 |   1920.000 |             1.150 |           139.130 |
| SVD-30 (svd30)                           | hunter         |   0.017 |   2880.000 |             1.150 |           208.696 |
| SVD-30 (svd30)                           | illusionist    |   0.300 |    183.333 |             2.567 |           107.143 |
| SVD-30 (svd30)                           | jammer         |   0.300 |    183.333 |             2.567 |           107.143 |
| SVD-30 (svd30)                           | laserTurret    |   0.300 |    266.667 |             2.567 |           155.844 |
| SVD-30 (svd30)                           | leaper         |   0.017 |   2640.000 |             1.150 |           191.304 |
| SVD-30 (svd30)                           | minelayer      |   0.017 |   2520.000 |             1.150 |           182.609 |
| SVD-30 (svd30)                           | monk           |   0.017 |   2760.000 |             1.150 |           200.000 |
| SVD-30 (svd30)                           | mortarman      |   0.017 |   3000.000 |             1.150 |           217.391 |
| SVD-30 (svd30)                           | netter         |   0.017 |   2880.000 |             1.150 |           208.696 |
| SVD-30 (svd30)                           | pistolero      |   0.017 |   1800.000 |             1.150 |           130.435 |
| SVD-30 (svd30)                           | poisoner       |   0.017 |   1920.000 |             1.150 |           139.130 |
| SVD-30 (svd30)                           | ram            |   0.300 |    333.333 |             2.567 |           194.805 |
| SVD-30 (svd30)                           | rocketeer      |   0.300 |    233.333 |             2.567 |           136.364 |
| SVD-30 (svd30)                           | rozstrojony    |   0.017 |   2700.000 |             1.150 |           195.652 |
| SVD-30 (svd30)                           | sentinelMech   |   1.150 |    195.652 |            10.467 |           107.484 |
| SVD-30 (svd30)                           | shade          |   0.017 |   3000.000 |             1.150 |           217.391 |
| SVD-30 (svd30)                           | shieldDrone    |   0.017 |   1800.000 |             1.150 |           130.435 |
| SVD-30 (svd30)                           | shielder       |   0.300 |    300.000 |             2.567 |           175.325 |
| SVD-30 (svd30)                           | shotgunner     |   0.300 |    173.333 |             2.567 |           101.299 |
| SVD-30 (svd30)                           | signaler       |   0.017 |   2400.000 |             1.150 |           173.913 |
| SVD-30 (svd30)                           | sniper         |   0.017 |   2100.000 |             1.150 |           152.174 |
| SVD-30 (svd30)                           | spider         |   0.300 |    183.333 |             2.567 |           107.143 |
| SVD-30 (svd30)                           | spotter        |   0.017 |   2280.000 |             1.150 |           165.217 |
| SVD-30 (svd30)                           | swarmNest      |   0.017 |   2520.000 |             1.150 |           182.609 |
| SVD-30 (svd30)                           | tunnelRat      |   0.017 |   1560.000 |             1.150 |           113.043 |
| SVD-30 (svd30)                           | turret         |   0.300 |    233.333 |             2.567 |           136.364 |
| SVD-30 (svd30)                           | warden         |   0.017 |   2700.000 |             1.150 |           195.652 |
| Błyskawica (chain)                       | absorber       |   0.717 |     89.302 |             6.317 |            50.660 |
| Błyskawica (chain)                       | assaulter      |   0.017 |   3600.000 |             2.817 |           106.509 |
| Błyskawica (chain)                       | bastion        |   0.717 |     97.674 |             6.317 |            55.409 |
| Błyskawica (chain)                       | bladeDancer    |   0.017 |   2520.000 |             2.817 |            74.556 |
| Błyskawica (chain)                       | blinker        |   0.017 |   2520.000 |             2.817 |            74.556 |
| Błyskawica (chain)                       | bombDrone      |   0.017 |   1200.000 |             2.817 |            35.503 |
| Błyskawica (chain)                       | bomber         |   0.017 |   2400.000 |             2.817 |            71.006 |
| Błyskawica (chain)                       | broodMother    |   0.717 |    111.628 |             6.317 |            63.325 |
| Błyskawica (chain)                       | caller         |   0.017 |   2400.000 |             2.817 |            71.006 |
| Błyskawica (chain)                       | carapace       |   0.717 |    167.442 |             6.317 |            94.987 |
| Błyskawica (chain)                       | chainer        |   0.717 |     86.512 |             6.317 |            49.077 |
| Błyskawica (chain)                       | chimera        |   1.417 |    155.294 |            18.333 |            60.000 |
| Błyskawica (chain)                       | colossus       |   0.717 |    125.581 |             6.317 |            71.240 |
| Błyskawica (chain)                       | crawler        |   0.017 |   1080.000 |             2.817 |            31.953 |
| Błyskawica (chain)                       | crusher        |   0.717 |    118.605 |             6.317 |            67.282 |
| Błyskawica (chain)                       | drone          |   0.017 |   1080.000 |             2.817 |            31.953 |
| Błyskawica (chain)                       | engineer       |   0.017 |   3300.000 |             2.817 |            97.633 |
| Błyskawica (chain)                       | engineerTurret |   0.017 |   2400.000 |             2.817 |            71.006 |
| Błyskawica (chain)                       | executor       |   1.417 |    155.294 |            18.333 |            60.000 |
| Błyskawica (chain)                       | flamer         |   0.017 |   3600.000 |             2.817 |           106.509 |
| Błyskawica (chain)                       | grenadier      |   0.017 |   3300.000 |             2.817 |            97.633 |
| Błyskawica (chain)                       | gunner         |   0.017 |   2700.000 |             2.817 |            79.882 |
| Błyskawica (chain)                       | hacker         |   0.017 |   1440.000 |             2.817 |            42.604 |
| Błyskawica (chain)                       | heavyGunner    |   0.717 |    111.628 |             6.317 |            63.325 |
| Błyskawica (chain)                       | helixGuard     |   0.717 |     90.698 |             6.317 |            51.451 |
| Błyskawica (chain)                       | helixMedic     |   0.017 |   1920.000 |             2.817 |            56.805 |
| Błyskawica (chain)                       | hunter         |   0.017 |   2880.000 |             2.817 |            85.207 |
| Błyskawica (chain)                       | illusionist    |   0.017 |   3300.000 |             2.817 |            97.633 |
| Błyskawica (chain)                       | jammer         |   0.017 |   3300.000 |             2.817 |            97.633 |
| Błyskawica (chain)                       | laserTurret    |   0.717 |    111.628 |             6.317 |            63.325 |
| Błyskawica (chain)                       | leaper         |   0.017 |   2640.000 |             2.817 |            78.107 |
| Błyskawica (chain)                       | minelayer      |   0.017 |   2520.000 |             2.817 |            74.556 |
| Błyskawica (chain)                       | monk           |   0.017 |   2760.000 |             2.817 |            81.657 |
| Błyskawica (chain)                       | mortarman      |   0.017 |   3000.000 |             2.817 |            88.757 |
| Błyskawica (chain)                       | netter         |   0.017 |   2880.000 |             2.817 |            85.207 |
| Błyskawica (chain)                       | pistolero      |   0.017 |   1800.000 |             2.817 |            53.254 |
| Błyskawica (chain)                       | poisoner       |   0.017 |   1920.000 |             2.817 |            56.805 |
| Błyskawica (chain)                       | ram            |   0.717 |    139.535 |             6.317 |            79.156 |
| Błyskawica (chain)                       | rocketeer      |   0.717 |     97.674 |             6.317 |            55.409 |
| Błyskawica (chain)                       | rozstrojony    |   0.017 |   2700.000 |             2.817 |            79.882 |
| Błyskawica (chain)                       | sentinelMech   |   1.417 |    158.824 |            18.333 |            61.364 |
| Błyskawica (chain)                       | shade          |   0.017 |   3000.000 |             2.817 |            88.757 |
| Błyskawica (chain)                       | shieldDrone    |   0.017 |   1800.000 |             2.817 |            53.254 |
| Błyskawica (chain)                       | shielder       |   0.717 |    125.581 |             6.317 |            71.240 |
| Błyskawica (chain)                       | shotgunner     |   0.017 |   3120.000 |             2.817 |            92.308 |
| Błyskawica (chain)                       | signaler       |   0.017 |   2400.000 |             2.817 |            71.006 |
| Błyskawica (chain)                       | sniper         |   0.017 |   2100.000 |             2.817 |            62.130 |
| Błyskawica (chain)                       | spider         |   0.017 |   3300.000 |             2.817 |            97.633 |
| Błyskawica (chain)                       | spotter        |   0.017 |   2280.000 |             2.817 |            67.456 |
| Błyskawica (chain)                       | swarmNest      |   0.017 |   2520.000 |             2.817 |            74.556 |
| Błyskawica (chain)                       | tunnelRat      |   0.017 |   1560.000 |             2.817 |            46.154 |
| Błyskawica (chain)                       | turret         |   0.717 |     97.674 |             6.317 |            55.409 |
| Błyskawica (chain)                       | warden         |   0.017 |   2700.000 |             2.817 |            79.882 |
| Rezonans (push)                          | absorber       |   0.617 |    103.784 |             5.417 |            59.077 |
| Rezonans (push)                          | assaulter      |   0.617 |     97.297 |             5.417 |            55.385 |
| Rezonans (push)                          | bastion        |   0.617 |    113.514 |             5.417 |            64.615 |
| Rezonans (push)                          | bladeDancer    |   0.617 |     68.108 |             5.417 |            38.769 |
| Rezonans (push)                          | blinker        |   0.617 |     68.108 |             5.417 |            38.769 |
| Rezonans (push)                          | bombDrone      |   0.017 |   1200.000 |             2.417 |            41.379 |
| Rezonans (push)                          | bomber         |   0.617 |     64.865 |             5.417 |            36.923 |
| Rezonans (push)                          | broodMother    |   1.217 |     65.753 |            17.433 |            22.945 |
| Rezonans (push)                          | caller         |   0.617 |     64.865 |             5.417 |            36.923 |
| Rezonans (push)                          | carapace       |   1.817 |     66.055 |            29.433 |            20.385 |
| Rezonans (push)                          | chainer        |   0.617 |    100.541 |             5.417 |            57.231 |
| Rezonans (push)                          | chimera        |   3.617 |     60.829 |            65.433 |            16.811 |
| Rezonans (push)                          | colossus       |   1.217 |     73.973 |            17.433 |            25.813 |
| Rezonans (push)                          | crawler        |   0.017 |   1080.000 |             2.417 |            37.241 |
| Rezonans (push)                          | crusher        |   1.217 |     69.863 |            17.433 |            24.379 |
| Rezonans (push)                          | drone          |   0.017 |   1080.000 |             2.417 |            37.241 |
| Rezonans (push)                          | engineer       |   0.617 |     89.189 |             5.417 |            50.769 |
| Rezonans (push)                          | engineerTurret |   0.617 |     64.865 |             5.417 |            36.923 |
| Rezonans (push)                          | executor       |   3.617 |     60.829 |            65.433 |            16.811 |
| Rezonans (push)                          | flamer         |   0.617 |     97.297 |             5.417 |            55.385 |
| Rezonans (push)                          | grenadier      |   0.617 |     89.189 |             5.417 |            50.769 |
| Rezonans (push)                          | gunner         |   0.617 |     72.973 |             5.417 |            41.538 |
| Rezonans (push)                          | hacker         |   0.017 |   1440.000 |             2.417 |            49.655 |
| Rezonans (push)                          | heavyGunner    |   1.217 |     65.753 |            17.433 |            22.945 |
| Rezonans (push)                          | helixGuard     |   0.617 |    105.405 |             5.417 |            60.000 |
| Rezonans (push)                          | helixMedic     |   0.017 |   1920.000 |             2.417 |            66.207 |
| Rezonans (push)                          | hunter         |   0.617 |     77.838 |             5.417 |            44.308 |
| Rezonans (push)                          | illusionist    |   0.617 |     89.189 |             5.417 |            50.769 |
| Rezonans (push)                          | jammer         |   0.617 |     89.189 |             5.417 |            50.769 |
| Rezonans (push)                          | laserTurret    |   1.217 |     65.753 |            17.433 |            22.945 |
| Rezonans (push)                          | leaper         |   0.617 |     71.351 |             5.417 |            40.615 |
| Rezonans (push)                          | minelayer      |   0.617 |     68.108 |             5.417 |            38.769 |
| Rezonans (push)                          | monk           |   0.617 |     74.595 |             5.417 |            42.462 |
| Rezonans (push)                          | mortarman      |   0.617 |     81.081 |             5.417 |            46.154 |
| Rezonans (push)                          | netter         |   0.617 |     77.838 |             5.417 |            44.308 |
| Rezonans (push)                          | pistolero      |   0.017 |   1800.000 |             2.417 |            62.069 |
| Rezonans (push)                          | poisoner       |   0.017 |   1920.000 |             2.417 |            66.207 |
| Rezonans (push)                          | ram            |   1.217 |     82.192 |            17.433 |            28.681 |
| Rezonans (push)                          | rocketeer      |   0.617 |    113.514 |             5.417 |            64.615 |
| Rezonans (push)                          | rozstrojony    |   0.617 |     72.973 |             5.417 |            41.538 |
| Rezonans (push)                          | sentinelMech   |   3.617 |     62.212 |            65.433 |            17.193 |
| Rezonans (push)                          | shade          |   0.617 |     81.081 |             5.417 |            46.154 |
| Rezonans (push)                          | shieldDrone    |   0.017 |   1800.000 |             2.417 |            62.069 |
| Rezonans (push)                          | shielder       |   1.217 |     73.973 |            17.433 |            25.813 |
| Rezonans (push)                          | shotgunner     |   0.617 |     84.324 |             5.417 |            48.000 |
| Rezonans (push)                          | signaler       |   0.617 |     64.865 |             5.417 |            36.923 |
| Rezonans (push)                          | sniper         |   0.017 |   2100.000 |             2.417 |            72.414 |
| Rezonans (push)                          | spider         |   0.617 |     89.189 |             5.417 |            50.769 |
| Rezonans (push)                          | spotter        |   0.617 |     61.622 |             5.417 |            35.077 |
| Rezonans (push)                          | swarmNest      |   0.617 |     68.108 |             5.417 |            38.769 |
| Rezonans (push)                          | tunnelRat      |   0.017 |   1560.000 |             2.417 |            53.793 |
| Rezonans (push)                          | turret         |   0.617 |    113.514 |             5.417 |            64.615 |
| Rezonans (push)                          | warden         |   0.617 |     72.973 |             5.417 |            41.538 |
| Fala uderzeniowa (shockwave)             | absorber       |  18.750 |      3.413 |           119.550 |             2.677 |
| Fala uderzeniowa (shockwave)             | assaulter      |  15.150 |      3.960 |           101.550 |             2.954 |
| Fala uderzeniowa (shockwave)             | bastion        |  18.750 |      3.733 |           119.550 |             2.928 |
| Fala uderzeniowa (shockwave)             | bladeDancer    |  11.550 |      3.636 |            83.550 |             2.513 |
| Fala uderzeniowa (shockwave)             | blinker        |  11.550 |      3.636 |            83.550 |             2.513 |
| Fala uderzeniowa (shockwave)             | bombDrone      |   1.533 |     13.043 |            29.550 |             3.384 |
| Fala uderzeniowa (shockwave)             | bomber         |   7.950 |      5.031 |            65.550 |             3.051 |
| Fala uderzeniowa (shockwave)             | broodMother    |  22.350 |      3.579 |                 ∞ |             2.917 |
| Fala uderzeniowa (shockwave)             | caller         |   7.950 |      5.031 |            65.550 |             3.051 |
| Fala uderzeniowa (shockwave)             | carapace       |  36.750 |      3.265 |                 ∞ |             2.917 |
| Fala uderzeniowa (shockwave)             | chainer        |  18.750 |      3.307 |           119.550 |             2.593 |
| Fala uderzeniowa (shockwave)             | chimera        |  72.750 |      3.024 |                 ∞ |             2.917 |
| Fala uderzeniowa (shockwave)             | colossus       |  25.950 |      3.468 |                 ∞ |             2.917 |
| Fala uderzeniowa (shockwave)             | crawler        |   1.533 |     11.739 |            29.550 |             3.046 |
| Fala uderzeniowa (shockwave)             | crusher        |  25.950 |      3.276 |                 ∞ |             2.792 |
| Fala uderzeniowa (shockwave)             | drone          |   1.533 |     11.739 |            29.550 |             3.046 |
| Fala uderzeniowa (shockwave)             | engineer       |  15.150 |      3.630 |           101.550 |             2.708 |
| Fala uderzeniowa (shockwave)             | engineerTurret |   7.950 |      5.031 |            65.550 |             3.051 |
| Fala uderzeniowa (shockwave)             | executor       |  72.750 |      3.024 |                 ∞ |             2.917 |
| Fala uderzeniowa (shockwave)             | flamer         |  15.150 |      3.960 |           101.550 |             2.954 |
| Fala uderzeniowa (shockwave)             | grenadier      |  15.150 |      3.630 |           101.550 |             2.708 |
| Fala uderzeniowa (shockwave)             | gunner         |  11.550 |      3.896 |            83.550 |             2.693 |
| Fala uderzeniowa (shockwave)             | hacker         |   4.350 |      5.517 |            47.550 |             2.524 |
| Fala uderzeniowa (shockwave)             | heavyGunner    |  22.350 |      3.579 |                 ∞ |             2.917 |
| Fala uderzeniowa (shockwave)             | helixGuard     |  18.750 |      3.467 |           119.550 |             2.719 |
| Fala uderzeniowa (shockwave)             | helixMedic     |   7.950 |      4.025 |            65.550 |             2.441 |
| Fala uderzeniowa (shockwave)             | hunter         |  11.550 |      4.156 |            83.550 |             2.873 |
| Fala uderzeniowa (shockwave)             | illusionist    |  15.150 |      3.630 |           101.550 |             2.708 |
| Fala uderzeniowa (shockwave)             | jammer         |  15.150 |      3.630 |           101.550 |             2.708 |
| Fala uderzeniowa (shockwave)             | laserTurret    |  22.350 |      3.579 |                 ∞ |             2.917 |
| Fala uderzeniowa (shockwave)             | leaper         |  11.550 |      3.810 |            83.550 |             2.633 |
| Fala uderzeniowa (shockwave)             | minelayer      |  11.550 |      3.636 |            83.550 |             2.513 |
| Fala uderzeniowa (shockwave)             | monk           |  11.550 |      3.983 |            83.550 |             2.753 |
| Fala uderzeniowa (shockwave)             | mortarman      |  11.550 |      4.329 |            83.550 |             2.992 |
| Fala uderzeniowa (shockwave)             | netter         |  11.550 |      4.156 |            83.550 |             2.873 |
| Fala uderzeniowa (shockwave)             | pistolero      |   4.350 |      6.897 |            47.550 |             3.155 |
| Fala uderzeniowa (shockwave)             | poisoner       |   7.950 |      4.025 |            65.550 |             2.441 |
| Fala uderzeniowa (shockwave)             | ram            |  29.550 |      3.384 |                 ∞ |             2.917 |
| Fala uderzeniowa (shockwave)             | rocketeer      |  18.750 |      3.733 |           119.550 |             2.928 |
| Fala uderzeniowa (shockwave)             | rozstrojony    |  11.550 |      3.896 |            83.550 |             2.693 |
| Fala uderzeniowa (shockwave)             | sentinelMech   |  76.350 |      2.947 |                 ∞ |             2.875 |
| Fala uderzeniowa (shockwave)             | shade          |  11.550 |      4.329 |            83.550 |             2.992 |
| Fala uderzeniowa (shockwave)             | shieldDrone    |   4.350 |      6.897 |            47.550 |             3.155 |
| Fala uderzeniowa (shockwave)             | shielder       |  25.950 |      3.468 |                 ∞ |             2.917 |
| Fala uderzeniowa (shockwave)             | shotgunner     |  15.150 |      3.432 |           101.550 |             2.560 |
| Fala uderzeniowa (shockwave)             | signaler       |   7.950 |      5.031 |            65.550 |             3.051 |
| Fala uderzeniowa (shockwave)             | sniper         |   7.950 |      4.403 |            65.550 |             2.670 |
| Fala uderzeniowa (shockwave)             | spider         |  15.150 |      3.630 |           101.550 |             2.708 |
| Fala uderzeniowa (shockwave)             | spotter        |   7.950 |      4.780 |            65.550 |             2.899 |
| Fala uderzeniowa (shockwave)             | swarmNest      |  11.550 |      3.636 |            83.550 |             2.513 |
| Fala uderzeniowa (shockwave)             | tunnelRat      |   4.350 |      5.977 |            47.550 |             2.734 |
| Fala uderzeniowa (shockwave)             | turret         |  18.750 |      3.733 |           119.550 |             2.928 |
| Fala uderzeniowa (shockwave)             | warden         |  11.550 |      3.896 |            83.550 |             2.693 |
| Ostrze: combo lekkie (plasmaBlade:combo) | absorber       |   0.417 |    153.600 |             3.083 |           103.784 |
| Ostrze: combo lekkie (plasmaBlade:combo) | assaulter      |   0.417 |    144.000 |             3.083 |            97.297 |
| Ostrze: combo lekkie (plasmaBlade:combo) | bastion        |   0.417 |    168.000 |             3.083 |           113.514 |
| Ostrze: combo lekkie (plasmaBlade:combo) | bladeDancer    |   0.250 |    168.000 |             2.083 |           100.800 |
| Ostrze: combo lekkie (plasmaBlade:combo) | blinker        |   0.250 |    168.000 |             2.083 |           100.800 |
| Ostrze: combo lekkie (plasmaBlade:combo) | bombDrone      |   0.083 |    240.000 |             0.917 |           109.091 |
| Ostrze: combo lekkie (plasmaBlade:combo) | bomber         |   0.250 |    160.000 |             1.583 |           126.316 |
| Ostrze: combo lekkie (plasmaBlade:combo) | broodMother    |   0.417 |    192.000 |             3.083 |           129.730 |
| Ostrze: combo lekkie (plasmaBlade:combo) | caller         |   0.250 |    160.000 |             1.583 |           126.316 |
| Ostrze: combo lekkie (plasmaBlade:combo) | carapace       |   0.917 |    130.909 |             4.917 |           122.034 |
| Ostrze: combo lekkie (plasmaBlade:combo) | chainer        |   0.417 |    148.800 |             3.083 |           100.541 |
| Ostrze: combo lekkie (plasmaBlade:combo) | chimera        |   1.583 |    138.947 |             8.250 |           133.333 |
| Ostrze: combo lekkie (plasmaBlade:combo) | colossus       |   0.417 |    216.000 |             3.083 |           145.946 |
| Ostrze: combo lekkie (plasmaBlade:combo) | crawler        |   0.083 |    216.000 |             0.917 |            98.182 |
| Ostrze: combo lekkie (plasmaBlade:combo) | crusher        |   0.417 |    204.000 |             3.083 |           137.838 |
| Ostrze: combo lekkie (plasmaBlade:combo) | drone          |   0.083 |    216.000 |             0.917 |            98.182 |
| Ostrze: combo lekkie (plasmaBlade:combo) | engineer       |   0.417 |    132.000 |             3.083 |            89.189 |
| Ostrze: combo lekkie (plasmaBlade:combo) | engineerTurret |   0.250 |    160.000 |             1.583 |           126.316 |
| Ostrze: combo lekkie (plasmaBlade:combo) | executor       |   1.583 |    138.947 |             8.250 |           133.333 |
| Ostrze: combo lekkie (plasmaBlade:combo) | flamer         |   0.417 |    144.000 |             3.083 |            97.297 |
| Ostrze: combo lekkie (plasmaBlade:combo) | grenadier      |   0.417 |    132.000 |             3.083 |            89.189 |
| Ostrze: combo lekkie (plasmaBlade:combo) | gunner         |   0.250 |    180.000 |             2.083 |           108.000 |
| Ostrze: combo lekkie (plasmaBlade:combo) | hacker         |   0.083 |    288.000 |             0.917 |           130.909 |
| Ostrze: combo lekkie (plasmaBlade:combo) | heavyGunner    |   0.417 |    192.000 |             3.083 |           129.730 |
| Ostrze: combo lekkie (plasmaBlade:combo) | helixGuard     |   0.250 |    260.000 |             2.083 |           156.000 |
| Ostrze: combo lekkie (plasmaBlade:combo) | helixMedic     |   0.250 |    128.000 |             1.583 |           101.053 |
| Ostrze: combo lekkie (plasmaBlade:combo) | hunter         |   0.250 |    192.000 |             2.083 |           115.200 |
| Ostrze: combo lekkie (plasmaBlade:combo) | illusionist    |   0.417 |    132.000 |             3.083 |            89.189 |
| Ostrze: combo lekkie (plasmaBlade:combo) | jammer         |   0.417 |    132.000 |             3.083 |            89.189 |
| Ostrze: combo lekkie (plasmaBlade:combo) | laserTurret    |   0.417 |    192.000 |             3.083 |           129.730 |
| Ostrze: combo lekkie (plasmaBlade:combo) | leaper         |   0.250 |    176.000 |             2.083 |           105.600 |
| Ostrze: combo lekkie (plasmaBlade:combo) | minelayer      |   0.250 |    168.000 |             2.083 |           100.800 |
| Ostrze: combo lekkie (plasmaBlade:combo) | monk           |   0.250 |    184.000 |             2.083 |           110.400 |
| Ostrze: combo lekkie (plasmaBlade:combo) | mortarman      |   0.250 |    200.000 |             2.083 |           120.000 |
| Ostrze: combo lekkie (plasmaBlade:combo) | netter         |   0.250 |    192.000 |             2.083 |           115.200 |
| Ostrze: combo lekkie (plasmaBlade:combo) | pistolero      |   0.250 |    120.000 |             1.583 |            94.737 |
| Ostrze: combo lekkie (plasmaBlade:combo) | poisoner       |   0.250 |    128.000 |             1.583 |           101.053 |
| Ostrze: combo lekkie (plasmaBlade:combo) | ram            |   0.750 |    133.333 |             4.250 |           117.647 |
| Ostrze: combo lekkie (plasmaBlade:combo) | rocketeer      |   0.417 |    168.000 |             3.083 |           113.514 |
| Ostrze: combo lekkie (plasmaBlade:combo) | rozstrojony    |   0.250 |    180.000 |             2.083 |           108.000 |
| Ostrze: combo lekkie (plasmaBlade:combo) | sentinelMech   |   1.583 |    142.105 |             8.750 |           128.571 |
| Ostrze: combo lekkie (plasmaBlade:combo) | shade          |   0.250 |    200.000 |             2.083 |           120.000 |
| Ostrze: combo lekkie (plasmaBlade:combo) | shieldDrone    |   0.250 |    120.000 |             1.583 |            94.737 |
| Ostrze: combo lekkie (plasmaBlade:combo) | shielder       |   0.417 |    216.000 |             3.083 |           145.946 |
| Ostrze: combo lekkie (plasmaBlade:combo) | shotgunner     |   0.417 |    124.800 |             3.083 |            84.324 |
| Ostrze: combo lekkie (plasmaBlade:combo) | signaler       |   0.250 |    160.000 |             1.583 |           126.316 |
| Ostrze: combo lekkie (plasmaBlade:combo) | sniper         |   0.250 |    140.000 |             1.583 |           110.526 |
| Ostrze: combo lekkie (plasmaBlade:combo) | spider         |   0.417 |    132.000 |             3.083 |            89.189 |
| Ostrze: combo lekkie (plasmaBlade:combo) | spotter        |   0.250 |    152.000 |             1.583 |           120.000 |
| Ostrze: combo lekkie (plasmaBlade:combo) | swarmNest      |   0.250 |    168.000 |             2.083 |           100.800 |
| Ostrze: combo lekkie (plasmaBlade:combo) | tunnelRat      |   0.250 |    104.000 |             1.583 |            82.105 |
| Ostrze: combo lekkie (plasmaBlade:combo) | turret         |   0.417 |    168.000 |             3.083 |           113.514 |
| Ostrze: combo lekkie (plasmaBlade:combo) | warden         |   0.250 |    180.000 |             2.083 |           108.000 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | absorber       |   0.667 |     96.000 |             5.333 |            60.000 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | assaulter      |   0.667 |     90.000 |             5.333 |            56.250 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | bastion        |   0.667 |    105.000 |             5.333 |            65.625 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | bladeDancer    |   0.667 |     63.000 |             5.333 |            39.375 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | blinker        |   0.667 |     63.000 |             5.333 |            39.375 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | bombDrone      |   0.083 |    240.000 |             2.417 |            41.379 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | bomber         |   0.667 |     60.000 |             5.333 |            37.500 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | broodMother    |   0.667 |    120.000 |             5.333 |            75.000 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | caller         |   0.667 |     60.000 |             5.333 |            37.500 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | carapace       |   1.250 |     96.000 |             8.250 |            72.727 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | chainer        |   0.667 |     93.000 |             5.333 |            58.125 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | chimera        |   2.417 |     91.034 |            14.083 |            78.107 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | colossus       |   0.667 |    135.000 |             5.333 |            84.375 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | crawler        |   0.083 |    216.000 |             2.417 |            37.241 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | crusher        |   0.667 |    127.500 |             5.333 |            79.688 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | drone          |   0.083 |    216.000 |             2.417 |            37.241 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | engineer       |   0.667 |     82.500 |             5.333 |            51.563 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | engineerTurret |   0.667 |     60.000 |             5.333 |            37.500 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | executor       |   2.417 |     91.034 |            14.083 |            78.107 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | flamer         |   0.667 |     90.000 |             5.333 |            56.250 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | grenadier      |   0.667 |     82.500 |             5.333 |            51.563 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | gunner         |   0.667 |     67.500 |             5.333 |            42.188 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | hacker         |   0.083 |    288.000 |             2.417 |            49.655 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | heavyGunner    |   0.667 |    120.000 |             5.333 |            75.000 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | helixGuard     |   0.667 |     97.500 |             5.333 |            60.938 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | helixMedic     |   0.667 |     48.000 |             5.333 |            30.000 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | hunter         |   0.667 |     72.000 |             5.333 |            45.000 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | illusionist    |   0.667 |     82.500 |             5.333 |            51.563 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | jammer         |   0.667 |     82.500 |             5.333 |            51.563 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | laserTurret    |   0.667 |    120.000 |             5.333 |            75.000 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | leaper         |   0.667 |     66.000 |             5.333 |            41.250 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | minelayer      |   0.667 |     63.000 |             5.333 |            39.375 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | monk           |   0.667 |     69.000 |             5.333 |            43.125 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | mortarman      |   0.667 |     75.000 |             5.333 |            46.875 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | netter         |   0.667 |     72.000 |             5.333 |            45.000 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | pistolero      |   0.667 |     45.000 |             5.333 |            28.125 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | poisoner       |   0.667 |     48.000 |             5.333 |            30.000 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | ram            |   0.667 |    150.000 |             5.333 |            93.750 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | rocketeer      |   0.667 |    105.000 |             5.333 |            65.625 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | rozstrojony    |   0.667 |     67.500 |             5.333 |            42.188 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | sentinelMech   |   2.417 |     93.103 |            14.083 |            79.882 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | shade          |   0.667 |     75.000 |             5.333 |            46.875 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | shieldDrone    |   0.667 |     45.000 |             5.333 |            28.125 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | shielder       |   0.667 |    135.000 |             5.333 |            84.375 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | shotgunner     |   0.667 |     78.000 |             5.333 |            48.750 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | signaler       |   0.667 |     60.000 |             5.333 |            37.500 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | sniper         |   0.667 |     52.500 |             5.333 |            32.813 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | spider         |   0.667 |     82.500 |             5.333 |            51.563 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | spotter        |   0.667 |     57.000 |             5.333 |            35.625 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | swarmNest      |   0.667 |     63.000 |             5.333 |            39.375 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | tunnelRat      |   0.667 |     39.000 |             5.333 |            24.375 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | turret         |   0.667 |    105.000 |             5.333 |            65.625 |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | warden         |   0.667 |     67.500 |             5.333 |            42.188 |

## Wariant przy ścianie — TTK paczki ×5 (informacyjnie)

| Wróg           | Ostrze paczki (s) | Moc paczki (s) | Strzelec paczki (s) | Mediana (s) | Ostrze / mediana | Moc / mediana | Strzelec / mediana | W przedziale |
| -------------- | ----------------: | -------------: | ------------------: | ----------: | ---------------: | ------------: | -----------------: | ------------ |
| absorber       |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| assaulter      |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| bastion        |             3.083 |          5.417 |               2.417 |       3.083 |            1.000 |         1.757 |              0.784 | TAK          |
| bladeDancer    |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| blinker        |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| bombDrone      |             0.917 |          2.417 |               0.917 |       0.917 |            1.000 |         2.636 |              1.000 | NIE          |
| bomber         |             1.583 |          2.433 |               1.417 |       1.583 |            1.000 |         1.537 |              0.895 | TAK          |
| broodMother    |             3.083 |          5.417 |               2.417 |       3.083 |            1.000 |         1.757 |              0.784 | TAK          |
| caller         |             1.583 |          2.433 |               1.417 |       1.583 |            1.000 |         1.537 |              0.895 | TAK          |
| carapace       |             4.917 |          5.433 |               5.317 |       5.317 |            0.925 |         1.022 |              1.000 | TAK          |
| chainer        |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| chimera        |             8.250 |         29.433 |              11.017 |      11.017 |            0.749 |         2.672 |              1.000 | NIE          |
| colossus       |             3.083 |          5.417 |               2.917 |       3.083 |            1.000 |         1.757 |              0.946 | TAK          |
| crawler        |             0.917 |          2.417 |               0.917 |       0.917 |            1.000 |         2.636 |              1.000 | NIE          |
| crusher        |             3.083 |          5.417 |               2.917 |       3.083 |            1.000 |         1.757 |              0.946 | TAK          |
| drone          |             0.917 |          2.417 |               0.917 |       0.917 |            1.000 |         2.636 |              1.000 | NIE          |
| engineer       |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| engineerTurret |             1.583 |          2.433 |               1.417 |       1.583 |            1.000 |         1.537 |              0.895 | TAK          |
| executor       |             8.250 |         29.433 |              11.017 |      11.017 |            0.749 |         2.672 |              1.000 | NIE          |
| flamer         |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| grenadier      |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| gunner         |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| hacker         |             0.917 |          2.417 |               0.917 |       0.917 |            1.000 |         2.636 |              1.000 | NIE          |
| heavyGunner    |             3.083 |          5.417 |               2.417 |       3.083 |            1.000 |         1.757 |              0.784 | TAK          |
| helixGuard     |             2.083 |          2.433 |               1.917 |       2.083 |            1.000 |         1.168 |              0.920 | TAK          |
| helixMedic     |             1.583 |          2.417 |               0.917 |       1.583 |            1.000 |         1.526 |              0.579 | TAK          |
| hunter         |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| illusionist    |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| jammer         |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| laserTurret    |             3.083 |          5.417 |               2.417 |       3.083 |            1.000 |         1.757 |              0.784 | TAK          |
| leaper         |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| minelayer      |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| monk           |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| mortarman      |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| netter         |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| pistolero      |             1.583 |          2.417 |               0.917 |       1.583 |            1.000 |         1.526 |              0.579 | TAK          |
| poisoner       |             1.583 |          2.417 |               0.917 |       1.583 |            1.000 |         1.526 |              0.579 | TAK          |
| ram            |             4.250 |          5.417 |               2.917 |       4.250 |            1.000 |         1.275 |              0.686 | TAK          |
| rocketeer      |             3.083 |          5.417 |               2.417 |       3.083 |            1.000 |         1.757 |              0.784 | TAK          |
| rozstrojony    |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| sentinelMech   |             8.750 |         29.433 |              11.017 |      11.017 |            0.794 |         2.672 |              1.000 | NIE          |
| shade          |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| shieldDrone    |             1.583 |          2.417 |               0.917 |       1.583 |            1.000 |         1.526 |              0.579 | TAK          |
| shielder       |             3.083 |          5.417 |               2.917 |       3.083 |            1.000 |         1.757 |              0.946 | TAK          |
| shotgunner     |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| signaler       |             1.583 |          2.433 |               1.417 |       1.583 |            1.000 |         1.537 |              0.895 | TAK          |
| sniper         |             1.583 |          2.417 |               1.417 |       1.583 |            1.000 |         1.526 |              0.895 | TAK          |
| spider         |             3.083 |          2.433 |               1.917 |       2.433 |            1.267 |         1.000 |              0.788 | TAK          |
| spotter        |             1.583 |          2.433 |               1.417 |       1.583 |            1.000 |         1.537 |              0.895 | TAK          |
| swarmNest      |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |
| tunnelRat      |             1.583 |          2.417 |               0.917 |       1.583 |            1.000 |         1.526 |              0.579 | TAK          |
| turret         |             3.083 |          5.417 |               2.417 |       3.083 |            1.000 |         1.757 |              0.784 | TAK          |
| warden         |             2.083 |          2.433 |               1.417 |       2.083 |            1.000 |         1.168 |              0.680 | TAK          |

| Wróg           | Wybrane ostrze    | Priorytet mocy (oba sloty) | Wybrana broń |
| -------------- | ----------------- | -------------------------- | ------------ |
| absorber       | plasmaBlade:combo | chain → push               | rifle        |
| assaulter      | plasmaBlade:combo | chain → push               | rifle        |
| bastion        | plasmaBlade:combo | chain → push               | rifle        |
| bladeDancer    | plasmaBlade:combo | chain → push               | rifle        |
| blinker        | plasmaBlade:combo | chain → push               | rifle        |
| bombDrone      | plasmaBlade:combo | chain → push               | rifle        |
| bomber         | plasmaBlade:combo | chain → push               | rifle        |
| broodMother    | plasmaBlade:combo | chain → push               | rifle        |
| caller         | plasmaBlade:combo | chain → push               | rifle        |
| carapace       | plasmaBlade:combo | chain → push               | rifle        |
| chainer        | plasmaBlade:combo | chain → push               | rifle        |
| chimera        | plasmaBlade:combo | chain → push               | scatter      |
| colossus       | plasmaBlade:combo | chain → push               | rifle        |
| crawler        | plasmaBlade:combo | chain → push               | rifle        |
| crusher        | plasmaBlade:combo | chain → push               | rifle        |
| drone          | plasmaBlade:combo | chain → push               | rifle        |
| engineer       | plasmaBlade:combo | chain → push               | rifle        |
| engineerTurret | plasmaBlade:combo | chain → push               | rifle        |
| executor       | plasmaBlade:combo | chain → push               | scatter      |
| flamer         | plasmaBlade:combo | chain → push               | rifle        |
| grenadier      | plasmaBlade:combo | chain → push               | rifle        |
| gunner         | plasmaBlade:combo | chain → push               | rifle        |
| hacker         | plasmaBlade:combo | chain → push               | rifle        |
| heavyGunner    | plasmaBlade:combo | chain → push               | rifle        |
| helixGuard     | plasmaBlade:combo | chain → push               | rifle        |
| helixMedic     | plasmaBlade:combo | chain → push               | rifle        |
| hunter         | plasmaBlade:combo | chain → push               | rifle        |
| illusionist    | plasmaBlade:combo | chain → push               | rifle        |
| jammer         | plasmaBlade:combo | chain → push               | rifle        |
| laserTurret    | plasmaBlade:combo | chain → push               | rifle        |
| leaper         | plasmaBlade:combo | chain → push               | rifle        |
| minelayer      | plasmaBlade:combo | chain → push               | rifle        |
| monk           | plasmaBlade:combo | chain → push               | rifle        |
| mortarman      | plasmaBlade:combo | chain → push               | rifle        |
| netter         | plasmaBlade:combo | chain → push               | rifle        |
| pistolero      | plasmaBlade:combo | chain → push               | rifle        |
| poisoner       | plasmaBlade:combo | chain → push               | rifle        |
| ram            | plasmaBlade:combo | chain → push               | rifle        |
| rocketeer      | plasmaBlade:combo | chain → push               | rifle        |
| rozstrojony    | plasmaBlade:combo | chain → push               | rifle        |
| sentinelMech   | plasmaBlade:combo | chain → push               | scatter      |
| shade          | plasmaBlade:combo | chain → push               | rifle        |
| shieldDrone    | plasmaBlade:combo | chain → push               | rifle        |
| shielder       | plasmaBlade:combo | chain → push               | rifle        |
| shotgunner     | plasmaBlade:combo | chain → push               | rifle        |
| signaler       | plasmaBlade:combo | chain → push               | rifle        |
| sniper         | plasmaBlade:combo | chain → push               | rifle        |
| spider         | plasmaBlade:combo | chain → push               | rifle        |
| spotter        | plasmaBlade:combo | chain → push               | rifle        |
| swarmNest      | plasmaBlade:combo | chain → push               | rifle        |
| tunnelRat      | plasmaBlade:combo | chain → push               | rifle        |
| turret         | plasmaBlade:combo | chain → push               | rifle        |
| warden         | plasmaBlade:combo | chain → push               | rifle        |

### Wariant przy ścianie — pojedyncze TTK

| Wróg           | Ostrze TTK (s) | Moc TTK (s) | Strzelec TTK (s) | Mediana (s) | Ostrze / mediana | Moc / mediana | Strzelec / mediana | W przedziale |
| -------------- | -------------: | ----------: | ---------------: | ----------: | ---------------: | ------------: | -----------------: | ------------ |
| absorber       |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| assaulter      |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| bastion        |          0.417 |       0.617 |            0.017 |       0.417 |            1.000 |         1.480 |              0.040 | NIE          |
| bladeDancer    |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| blinker        |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| bombDrone      |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| bomber         |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| broodMother    |          0.417 |       0.617 |            0.017 |       0.417 |            1.000 |         1.480 |              0.040 | NIE          |
| caller         |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| carapace       |          0.917 |       0.633 |            0.683 |       0.683 |            1.341 |         0.927 |              1.000 | TAK          |
| chainer        |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| chimera        |          1.583 |       1.817 |            1.317 |       1.583 |            1.000 |         1.147 |              0.832 | TAK          |
| colossus       |          0.417 |       0.617 |            0.517 |       0.517 |            0.806 |         1.194 |              1.000 | TAK          |
| crawler        |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| crusher        |          0.417 |       0.617 |            0.517 |       0.517 |            0.806 |         1.194 |              1.000 | TAK          |
| drone          |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| engineer       |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| engineerTurret |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| executor       |          1.583 |       1.817 |            1.317 |       1.583 |            1.000 |         1.147 |              0.832 | TAK          |
| flamer         |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| grenadier      |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| gunner         |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| hacker         |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| heavyGunner    |          0.417 |       0.617 |            0.017 |       0.417 |            1.000 |         1.480 |              0.040 | NIE          |
| helixGuard     |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| helixMedic     |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| hunter         |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| illusionist    |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| jammer         |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| laserTurret    |          0.417 |       0.617 |            0.017 |       0.417 |            1.000 |         1.480 |              0.040 | NIE          |
| leaper         |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| minelayer      |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| monk           |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| mortarman      |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| netter         |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| pistolero      |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| poisoner       |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| ram            |          0.667 |       0.617 |            0.517 |       0.617 |            1.081 |         1.000 |              0.838 | TAK          |
| rocketeer      |          0.417 |       0.617 |            0.017 |       0.417 |            1.000 |         1.480 |              0.040 | NIE          |
| rozstrojony    |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| sentinelMech   |          1.583 |       1.817 |            1.317 |       1.583 |            1.000 |         1.147 |              0.832 | TAK          |
| shade          |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| shieldDrone    |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| shielder       |          0.417 |       0.617 |            0.517 |       0.517 |            0.806 |         1.194 |              1.000 | TAK          |
| shotgunner     |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| signaler       |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| sniper         |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| spider         |          0.417 |       0.033 |            0.017 |       0.033 |           12.500 |         1.000 |              0.500 | NIE          |
| spotter        |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| swarmNest      |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |
| tunnelRat      |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| turret         |          0.417 |       0.617 |            0.017 |       0.417 |            1.000 |         1.480 |              0.040 | NIE          |
| warden         |          0.250 |       0.033 |            0.017 |       0.033 |            7.500 |         1.000 |              0.500 | NIE          |

| Wróg           | Wybrane ostrze    | Priorytet mocy (oba sloty) | Wybrana broń |
| -------------- | ----------------- | -------------------------- | ------------ |
| absorber       | plasmaBlade:combo | chain → push               | scatter      |
| assaulter      | plasmaBlade:combo | chain → push               | scatter      |
| bastion        | plasmaBlade:combo | chain → push               | scatter      |
| bladeDancer    | plasmaBlade:combo | chain → push               | scatter      |
| blinker        | plasmaBlade:combo | chain → push               | scatter      |
| bombDrone      | plasmaBlade:combo | chain → push               | scatter      |
| bomber         | plasmaBlade:combo | chain → push               | scatter      |
| broodMother    | plasmaBlade:combo | chain → push               | scatter      |
| caller         | plasmaBlade:combo | chain → push               | scatter      |
| carapace       | plasmaBlade:combo | chain → push               | scatter      |
| chainer        | plasmaBlade:combo | chain → push               | scatter      |
| chimera        | plasmaBlade:combo | chain → push               | rifle        |
| colossus       | plasmaBlade:combo | chain → push               | rifle        |
| crawler        | plasmaBlade:combo | chain → push               | scatter      |
| crusher        | plasmaBlade:combo | chain → push               | rifle        |
| drone          | plasmaBlade:combo | chain → push               | scatter      |
| engineer       | plasmaBlade:combo | chain → push               | scatter      |
| engineerTurret | plasmaBlade:combo | chain → push               | scatter      |
| executor       | plasmaBlade:combo | chain → push               | rifle        |
| flamer         | plasmaBlade:combo | chain → push               | scatter      |
| grenadier      | plasmaBlade:combo | chain → push               | scatter      |
| gunner         | plasmaBlade:combo | chain → push               | scatter      |
| hacker         | plasmaBlade:combo | chain → push               | scatter      |
| heavyGunner    | plasmaBlade:combo | chain → push               | scatter      |
| helixGuard     | plasmaBlade:combo | chain → push               | scatter      |
| helixMedic     | plasmaBlade:combo | chain → push               | scatter      |
| hunter         | plasmaBlade:combo | chain → push               | scatter      |
| illusionist    | plasmaBlade:combo | chain → push               | scatter      |
| jammer         | plasmaBlade:combo | chain → push               | scatter      |
| laserTurret    | plasmaBlade:combo | chain → push               | scatter      |
| leaper         | plasmaBlade:combo | chain → push               | scatter      |
| minelayer      | plasmaBlade:combo | chain → push               | scatter      |
| monk           | plasmaBlade:combo | chain → push               | scatter      |
| mortarman      | plasmaBlade:combo | chain → push               | scatter      |
| netter         | plasmaBlade:combo | chain → push               | scatter      |
| pistolero      | plasmaBlade:combo | chain → push               | scatter      |
| poisoner       | plasmaBlade:combo | chain → push               | scatter      |
| ram            | plasmaBlade:heavy | chain → push               | rifle        |
| rocketeer      | plasmaBlade:combo | chain → push               | scatter      |
| rozstrojony    | plasmaBlade:combo | chain → push               | scatter      |
| sentinelMech   | plasmaBlade:combo | chain → push               | rifle        |
| shade          | plasmaBlade:combo | chain → push               | scatter      |
| shieldDrone    | plasmaBlade:combo | chain → push               | scatter      |
| shielder       | plasmaBlade:combo | chain → push               | rifle        |
| shotgunner     | plasmaBlade:combo | chain → push               | scatter      |
| signaler       | plasmaBlade:combo | chain → push               | scatter      |
| sniper         | plasmaBlade:combo | chain → push               | scatter      |
| spider         | plasmaBlade:combo | chain → push               | scatter      |
| spotter        | plasmaBlade:combo | chain → push               | scatter      |
| swarmNest      | plasmaBlade:combo | chain → push               | scatter      |
| tunnelRat      | plasmaBlade:combo | chain → push               | scatter      |
| turret         | plasmaBlade:combo | chain → push               | scatter      |
| warden         | plasmaBlade:combo | chain → push               | scatter      |

### Moce przy ścianie (tylko narzędzia, których wynik różni się od otwartej przestrzeni)

| Narzędzie                    | Wróg           | TTK (s) | DPS (HP/s) | TTK paczki ×5 (s) | DPS paczki (HP/s) |
| ---------------------------- | -------------- | ------: | ---------: | ----------------: | ----------------: |
| Błyskawica (chain)           | absorber       |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | assaulter      |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | bastion        |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | bladeDancer    |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | blinker        |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | bombDrone      |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | bomber         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | broodMother    |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | caller         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | carapace       |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | chainer        |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | chimera        |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | colossus       |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | crawler        |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | crusher        |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | drone          |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | engineer       |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | engineerTurret |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | executor       |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | flamer         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | grenadier      |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | gunner         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | hacker         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | heavyGunner    |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | helixGuard     |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | helixMedic     |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | hunter         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | illusionist    |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | jammer         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | laserTurret    |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | leaper         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | minelayer      |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | monk           |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | mortarman      |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | netter         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | pistolero      |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | poisoner       |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | ram            |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | rocketeer      |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | rozstrojony    |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | sentinelMech   |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | shade          |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | shieldDrone    |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | shielder       |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | shotgunner     |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | signaler       |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | sniper         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | spider         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | spotter        |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | swarmNest      |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | tunnelRat      |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | turret         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Błyskawica (chain)           | warden         |       ∞ |      0.000 |                 ∞ |             0.000 |
| Rezonans (push)              | absorber       |   0.033 |   1920.000 |             2.433 |           131.507 |
| Rezonans (push)              | assaulter      |   0.033 |   1800.000 |             2.433 |           123.288 |
| Rezonans (push)              | bastion        |   0.617 |    113.514 |             5.417 |            64.615 |
| Rezonans (push)              | bladeDancer    |   0.033 |   1260.000 |             2.433 |            86.301 |
| Rezonans (push)              | blinker        |   0.033 |   1260.000 |             2.433 |            86.301 |
| Rezonans (push)              | bombDrone      |   0.017 |   1200.000 |             2.417 |            41.379 |
| Rezonans (push)              | bomber         |   0.033 |   1200.000 |             2.433 |            82.192 |
| Rezonans (push)              | broodMother    |   0.617 |    129.730 |             5.417 |            73.846 |
| Rezonans (push)              | caller         |   0.033 |   1200.000 |             2.433 |            82.192 |
| Rezonans (push)              | carapace       |   0.633 |    189.474 |             5.433 |           110.429 |
| Rezonans (push)              | chainer        |   0.033 |   1860.000 |             2.433 |           127.397 |
| Rezonans (push)              | chimera        |   1.817 |    121.101 |            29.433 |            37.373 |
| Rezonans (push)              | colossus       |   0.617 |    145.946 |             5.417 |            83.077 |
| Rezonans (push)              | crawler        |   0.017 |   1080.000 |             2.417 |            37.241 |
| Rezonans (push)              | crusher        |   0.617 |    137.838 |             5.417 |            78.462 |
| Rezonans (push)              | drone          |   0.017 |   1080.000 |             2.417 |            37.241 |
| Rezonans (push)              | engineer       |   0.033 |   1650.000 |             2.433 |           113.014 |
| Rezonans (push)              | engineerTurret |   0.033 |   1200.000 |             2.433 |            82.192 |
| Rezonans (push)              | executor       |   1.817 |    121.101 |            29.433 |            37.373 |
| Rezonans (push)              | flamer         |   0.033 |   1800.000 |             2.433 |           123.288 |
| Rezonans (push)              | grenadier      |   0.033 |   1650.000 |             2.433 |           113.014 |
| Rezonans (push)              | gunner         |   0.033 |   1350.000 |             2.433 |            92.466 |
| Rezonans (push)              | hacker         |   0.017 |   1440.000 |             2.417 |            49.655 |
| Rezonans (push)              | heavyGunner    |   0.617 |    129.730 |             5.417 |            73.846 |
| Rezonans (push)              | helixGuard     |   0.033 |   1950.000 |             2.433 |           133.562 |
| Rezonans (push)              | helixMedic     |   0.017 |   1920.000 |             2.417 |            66.207 |
| Rezonans (push)              | hunter         |   0.033 |   1440.000 |             2.433 |            98.630 |
| Rezonans (push)              | illusionist    |   0.033 |   1650.000 |             2.433 |           113.014 |
| Rezonans (push)              | jammer         |   0.033 |   1650.000 |             2.433 |           113.014 |
| Rezonans (push)              | laserTurret    |   0.617 |    129.730 |             5.417 |            73.846 |
| Rezonans (push)              | leaper         |   0.033 |   1320.000 |             2.433 |            90.411 |
| Rezonans (push)              | minelayer      |   0.033 |   1260.000 |             2.433 |            86.301 |
| Rezonans (push)              | monk           |   0.033 |   1380.000 |             2.433 |            94.521 |
| Rezonans (push)              | mortarman      |   0.033 |   1500.000 |             2.433 |           102.740 |
| Rezonans (push)              | netter         |   0.033 |   1440.000 |             2.433 |            98.630 |
| Rezonans (push)              | pistolero      |   0.017 |   1800.000 |             2.417 |            62.069 |
| Rezonans (push)              | poisoner       |   0.017 |   1920.000 |             2.417 |            66.207 |
| Rezonans (push)              | ram            |   0.617 |    162.162 |             5.417 |            92.308 |
| Rezonans (push)              | rocketeer      |   0.617 |    113.514 |             5.417 |            64.615 |
| Rezonans (push)              | rozstrojony    |   0.033 |   1350.000 |             2.433 |            92.466 |
| Rezonans (push)              | sentinelMech   |   1.817 |    123.853 |            29.433 |            38.222 |
| Rezonans (push)              | shade          |   0.033 |   1500.000 |             2.433 |           102.740 |
| Rezonans (push)              | shieldDrone    |   0.017 |   1800.000 |             2.417 |            62.069 |
| Rezonans (push)              | shielder       |   0.617 |    145.946 |             5.417 |            83.077 |
| Rezonans (push)              | shotgunner     |   0.033 |   1560.000 |             2.433 |           106.849 |
| Rezonans (push)              | signaler       |   0.033 |   1200.000 |             2.433 |            82.192 |
| Rezonans (push)              | sniper         |   0.017 |   2100.000 |             2.417 |            72.414 |
| Rezonans (push)              | spider         |   0.033 |   1650.000 |             2.433 |           113.014 |
| Rezonans (push)              | spotter        |   0.033 |   1140.000 |             2.433 |            78.082 |
| Rezonans (push)              | swarmNest      |   0.033 |   1260.000 |             2.433 |            86.301 |
| Rezonans (push)              | tunnelRat      |   0.017 |   1560.000 |             2.417 |            53.793 |
| Rezonans (push)              | turret         |   0.617 |    113.514 |             5.417 |            64.615 |
| Rezonans (push)              | warden         |   0.033 |   1350.000 |             2.433 |            92.466 |
| Fala uderzeniowa (shockwave) | absorber       |   4.350 |     14.713 |            47.550 |             6.730 |
| Fala uderzeniowa (shockwave) | assaulter      |   1.550 |     38.710 |            29.567 |            10.147 |
| Fala uderzeniowa (shockwave) | bastion        |   4.350 |     16.092 |            47.550 |             7.361 |
| Fala uderzeniowa (shockwave) | bladeDancer    |   1.550 |     27.097 |            29.567 |             7.103 |
| Fala uderzeniowa (shockwave) | blinker        |   1.550 |     27.097 |            29.567 |             7.103 |
| Fala uderzeniowa (shockwave) | bombDrone      |   0.033 |    600.000 |            11.567 |             8.646 |
| Fala uderzeniowa (shockwave) | bomber         |   1.533 |     26.087 |            29.550 |             6.768 |
| Fala uderzeniowa (shockwave) | broodMother    |   4.367 |     18.321 |            47.567 |             8.409 |
| Fala uderzeniowa (shockwave) | caller         |   1.533 |     26.087 |            29.550 |             6.768 |
| Fala uderzeniowa (shockwave) | carapace       |   7.967 |     15.063 |            65.567 |             9.151 |
| Fala uderzeniowa (shockwave) | chainer        |   4.350 |     14.253 |            47.550 |             6.519 |
| Fala uderzeniowa (shockwave) | chimera        |  22.350 |      9.843 |                 ∞ |             8.083 |
| Fala uderzeniowa (shockwave) | colossus       |   4.367 |     20.611 |            47.567 |             9.460 |
| Fala uderzeniowa (shockwave) | crawler        |   0.033 |    540.000 |            11.567 |             7.781 |
| Fala uderzeniowa (shockwave) | crusher        |   4.367 |     19.466 |            47.567 |             8.935 |
| Fala uderzeniowa (shockwave) | drone          |   0.033 |    540.000 |            11.567 |             7.781 |
| Fala uderzeniowa (shockwave) | engineer       |   1.550 |     35.484 |            29.567 |             9.301 |
| Fala uderzeniowa (shockwave) | engineerTurret |   1.533 |     26.087 |            29.550 |             6.768 |
| Fala uderzeniowa (shockwave) | executor       |  22.350 |      9.843 |                 ∞ |             8.083 |
| Fala uderzeniowa (shockwave) | flamer         |   1.550 |     38.710 |            29.567 |            10.147 |
| Fala uderzeniowa (shockwave) | grenadier      |   1.550 |     35.484 |            29.567 |             9.301 |
| Fala uderzeniowa (shockwave) | gunner         |   1.550 |     29.032 |            29.567 |             7.610 |
| Fala uderzeniowa (shockwave) | hacker         |   0.033 |    720.000 |            11.567 |            10.375 |
| Fala uderzeniowa (shockwave) | heavyGunner    |   4.367 |     18.321 |            47.567 |             8.409 |
| Fala uderzeniowa (shockwave) | helixGuard     |   4.350 |     14.943 |            47.550 |             6.835 |
| Fala uderzeniowa (shockwave) | helixMedic     |   1.533 |     20.870 |            29.550 |             5.415 |
| Fala uderzeniowa (shockwave) | hunter         |   1.550 |     30.968 |            29.567 |             8.117 |
| Fala uderzeniowa (shockwave) | illusionist    |   1.550 |     35.484 |            29.567 |             9.301 |
| Fala uderzeniowa (shockwave) | jammer         |   1.550 |     35.484 |            29.567 |             9.301 |
| Fala uderzeniowa (shockwave) | laserTurret    |   4.367 |     18.321 |            47.567 |             8.409 |
| Fala uderzeniowa (shockwave) | leaper         |   1.550 |     28.387 |            29.567 |             7.441 |
| Fala uderzeniowa (shockwave) | minelayer      |   1.550 |     27.097 |            29.567 |             7.103 |
| Fala uderzeniowa (shockwave) | monk           |   1.550 |     29.677 |            29.567 |             7.779 |
| Fala uderzeniowa (shockwave) | mortarman      |   1.550 |     32.258 |            29.567 |             8.455 |
| Fala uderzeniowa (shockwave) | netter         |   1.550 |     30.968 |            29.567 |             8.117 |
| Fala uderzeniowa (shockwave) | pistolero      |   0.033 |    900.000 |            11.567 |            12.968 |
| Fala uderzeniowa (shockwave) | poisoner       |   1.533 |     20.870 |            29.550 |             5.415 |
| Fala uderzeniowa (shockwave) | ram            |   7.950 |     12.579 |            65.550 |             7.628 |
| Fala uderzeniowa (shockwave) | rocketeer      |   4.350 |     16.092 |            47.550 |             7.361 |
| Fala uderzeniowa (shockwave) | rozstrojony    |   1.550 |     29.032 |            29.567 |             7.610 |
| Fala uderzeniowa (shockwave) | sentinelMech   |  22.367 |     10.060 |                 ∞ |             8.250 |
| Fala uderzeniowa (shockwave) | shade          |   1.550 |     32.258 |            29.567 |             8.455 |
| Fala uderzeniowa (shockwave) | shieldDrone    |   0.033 |    900.000 |            11.567 |            12.968 |
| Fala uderzeniowa (shockwave) | shielder       |   4.367 |     20.611 |            47.567 |             9.460 |
| Fala uderzeniowa (shockwave) | shotgunner     |   1.550 |     33.548 |            29.567 |             8.794 |
| Fala uderzeniowa (shockwave) | signaler       |   1.533 |     26.087 |            29.550 |             6.768 |
| Fala uderzeniowa (shockwave) | sniper         |   1.533 |     22.826 |            29.550 |             5.922 |
| Fala uderzeniowa (shockwave) | spider         |   1.550 |     35.484 |            29.567 |             9.301 |
| Fala uderzeniowa (shockwave) | spotter        |   1.533 |     24.783 |            29.550 |             6.430 |
| Fala uderzeniowa (shockwave) | swarmNest      |   1.550 |     27.097 |            29.567 |             7.103 |
| Fala uderzeniowa (shockwave) | tunnelRat      |   0.033 |    780.000 |            11.567 |            11.239 |
| Fala uderzeniowa (shockwave) | turret         |   4.350 |     16.092 |            47.550 |             7.361 |
| Fala uderzeniowa (shockwave) | warden         |   1.550 |     29.032 |            29.567 |             7.610 |

## Bossowie — pojedyncze starcia (informacyjnie)

Symulacja korzysta z progów HP i wzorców faz z danych bossa oraz długości nietykalności z `tuning.enemies.phaseShiftS`. Gracz ponawia ataki także podczas przejść i działania tarczy. Pojedynki z bossami są liczone poza bramką F2.

### Otwarta przestrzeń

| Wróg            | Ostrze TTK (s) | Moc TTK (s) | Strzelec TTK (s) | Mediana (s) | Ostrze / mediana | Moc / mediana | Strzelec / mediana | W przedziale |
| --------------- | -------------: | ----------: | ---------------: | ----------: | ---------------: | ------------: | -----------------: | ------------ |
| goliat          |         15.750 |      48.433 |           20.017 |      20.017 |            0.787 |         2.420 |              1.000 | NIE          |
| infernex        |         17.083 |      55.633 |           21.350 |      21.350 |            0.800 |         2.606 |              1.000 | NIE          |
| kane            |         17.583 |      53.233 |           24.183 |      24.183 |            0.727 |         2.201 |              1.000 | NIE          |
| lind            |         25.417 |      96.433 |           36.683 |      36.683 |            0.693 |         2.629 |              1.000 | NIE          |
| orbisDirector   |          6.917 |      14.833 |            8.183 |       8.183 |            0.845 |         1.813 |              1.000 | TAK          |
| orbisStrikeLead |          5.083 |       9.233 |            5.350 |       5.350 |            0.950 |         1.726 |              1.000 | TAK          |
| paragon         |         13.583 |      38.833 |           16.517 |      16.517 |            0.822 |         2.351 |              1.000 | NIE          |
| scrapMech       |         14.917 |      46.033 |           18.117 |      18.117 |            0.823 |         2.541 |              1.000 | NIE          |
| securityChief   |          8.417 |      22.033 |            8.850 |       8.850 |            0.951 |         2.490 |              1.000 | NIE          |
| twin            |         19.083 |      55.633 |           22.017 |      22.017 |            0.867 |         2.527 |              1.000 | NIE          |
| twin_echo       |          3.583 |       2.417 |            2.817 |       2.817 |            1.272 |         0.858 |              1.000 | TAK          |

| Wróg            | Wybrane ostrze    | Priorytet mocy (oba sloty) | Wybrana broń |
| --------------- | ----------------- | -------------------------- | ------------ |
| goliat          | plasmaBlade:combo | chain → push               | scatter      |
| infernex        | plasmaBlade:combo | chain → push               | scatter      |
| kane            | plasmaBlade:combo | chain → push               | scatter      |
| lind            | plasmaBlade:combo | chain → push               | scatter      |
| orbisDirector   | plasmaBlade:combo | chain → push               | scatter      |
| orbisStrikeLead | plasmaBlade:combo | chain → push               | scatter      |
| paragon         | plasmaBlade:combo | chain → push               | scatter      |
| scrapMech       | plasmaBlade:combo | chain → push               | rifle        |
| securityChief   | plasmaBlade:combo | chain → push               | scatter      |
| twin            | plasmaBlade:combo | chain → push               | scatter      |
| twin_echo       | plasmaBlade:combo | chain → push               | rifle        |

| Narzędzie                                | Boss            | TTK (s) | DPS (HP/s) | Wejścia w fazy (s)                   |
| ---------------------------------------- | --------------- | ------: | ---------: | ------------------------------------ |
| ACR-X (acrX)                             | goliat          |  15.917 |    119.372 | 1 (0.000) → 2 (3.717) → 3 (9.417)    |
| ACR-X (acrX)                             | infernex        |  18.867 |    111.307 | 1 (0.000) → 2 (5.067) → 3 (11.967)   |
| ACR-X (acrX)                             | kane            |  19.067 |    104.895 | 1 (0.000) → 2 (5.667) → 3 (12.367)   |
| ACR-X (acrX)                             | lind            |  30.967 |    109.795 | 1 (0.000) → 2 (11.867) → 3 (22.617)  |
| ACR-X (acrX)                             | orbisDirector   |   6.067 |    118.681 | 1 (0.000) → 2 (1.417) → 3 (3.817)    |
| ACR-X (acrX)                             | orbisStrikeLead |   4.967 |    137.919 | 1 (0.000)                            |
| ACR-X (acrX)                             | paragon         |  14.717 |    108.720 | 1 (0.000) → 2 (3.217) → 3 (9.017)    |
| ACR-X (acrX)                             | scrapMech       |  15.517 |    122.449 | 1 (0.000) → 2 (3.417) → 3 (9.317)    |
| ACR-X (acrX)                             | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.817) → 3 (5.567)    |
| ACR-X (acrX)                             | twin            |  19.767 |    106.239 | 1 (0.000) → 2 (5.567) → 3 (12.467)   |
| ACR-X (acrX)                             | twin_echo       |   2.817 |    170.414 | 1 (0.000)                            |
| AK-94 (ak94)                             | goliat          |  19.517 |     97.353 | 1 (0.000) → 2 (4.717) → 3 (11.717)   |
| AK-94 (ak94)                             | infernex        |  22.717 |     92.443 | 1 (0.000) → 2 (5.117) → 3 (13.917)   |
| AK-94 (ak94)                             | kane            |  22.717 |     88.041 | 1 (0.000) → 2 (7.517) → 3 (14.717)   |
| AK-94 (ak94)                             | lind            |  33.017 |    102.978 | 1 (0.000) → 2 (12.017) → 3 (23.917)  |
| AK-94 (ak94)                             | orbisDirector   |   8.517 |     84.540 | 1 (0.000) → 2 (1.317) → 3 (5.017)    |
| AK-94 (ak94)                             | orbisStrikeLead |   5.017 |    136.545 | 1 (0.000)                            |
| AK-94 (ak94)                             | paragon         |  14.417 |    110.983 | 1 (0.000) → 2 (2.917) → 3 (8.817)    |
| AK-94 (ak94)                             | scrapMech       |  17.517 |    108.468 | 1 (0.000) → 2 (4.517) → 3 (11.417)   |
| AK-94 (ak94)                             | securityChief   |   8.917 |    100.935 | 1 (0.000) → 2 (1.617) → 3 (5.617)    |
| AK-94 (ak94)                             | twin            |  22.917 |     91.636 | 1 (0.000) → 2 (5.117) → 3 (14.417)   |
| AK-94 (ak94)                             | twin_echo       |   2.517 |    190.728 | 1 (0.000)                            |
| AR-19 (ar19)                             | goliat          |  19.517 |     97.353 | 1 (0.000) → 2 (5.017) → 3 (12.267)   |
| AR-19 (ar19)                             | infernex        |  21.433 |     97.978 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| AR-19 (ar19)                             | kane            |  19.767 |    101.180 | 1 (0.000) → 2 (6.100) → 3 (13.100)   |
| AR-19 (ar19)                             | lind            |  35.517 |     95.730 | 1 (0.000) → 2 (12.433) → 3 (25.600)  |
| AR-19 (ar19)                             | orbisDirector   |   8.683 |     82.917 | 1 (0.000) → 2 (1.350) → 3 (5.100)    |
| AR-19 (ar19)                             | orbisStrikeLead |   5.183 |    132.154 | 1 (0.000)                            |
| AR-19 (ar19)                             | paragon         |  15.433 |    103.672 | 1 (0.000) → 2 (3.100) → 3 (9.267)    |
| AR-19 (ar19)                             | scrapMech       |  18.683 |    101.695 | 1 (0.000) → 2 (4.767) → 3 (11.933)   |
| AR-19 (ar19)                             | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (1.683) → 3 (5.767)    |
| AR-19 (ar19)                             | twin            |  21.433 |     97.978 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| AR-19 (ar19)                             | twin_echo       |   2.600 |    184.615 | 1 (0.000)                            |
| Łukomiot (arcCaster)                     | goliat          |  65.517 |     29.000 | 1 (0.000) → 2 (20.017) → 3 (42.767)  |
| Łukomiot (arcCaster)                     | infernex        |  72.517 |     28.959 | 1 (0.000) → 2 (23.267) → 3 (48.017)  |
| Łukomiot (arcCaster)                     | kane            |  70.517 |     28.362 | 1 (0.000) → 2 (21.767) → 3 (46.017)  |
| Łukomiot (arcCaster)                     | lind            |       ∞ |     18.118 | 1 (0.000) → 2 (98.767) → 3 (147.767) |
| Łukomiot (arcCaster)                     | orbisDirector   |  26.767 |     26.899 | 1 (0.000) → 2 (7.517) → 3 (18.017)   |
| Łukomiot (arcCaster)                     | orbisStrikeLead |  21.767 |     31.470 | 1 (0.000)                            |
| Łukomiot (arcCaster)                     | paragon         |  65.517 |     24.421 | 1 (0.000) → 2 (18.017) → 3 (39.017)  |
| Łukomiot (arcCaster)                     | scrapMech       |  65.517 |     29.000 | 1 (0.000) → 2 (23.267) → 3 (46.017)  |
| Łukomiot (arcCaster)                     | securityChief   |  58.267 |     15.446 | 1 (0.000) → 2 (9.267) → 3 (21.517)   |
| Łukomiot (arcCaster)                     | twin            |  72.517 |     28.959 | 1 (0.000) → 2 (23.267) → 3 (48.017)  |
| Łukomiot (arcCaster)                     | twin_echo       |  14.767 |     32.506 | 1 (0.000)                            |
| AUG-A9 (augA9)                           | goliat          |  19.517 |     97.353 | 1 (0.000) → 2 (5.017) → 3 (12.267)   |
| AUG-A9 (augA9)                           | infernex        |  21.433 |     97.978 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| AUG-A9 (augA9)                           | kane            |  19.767 |    101.180 | 1 (0.000) → 2 (6.100) → 3 (13.100)   |
| AUG-A9 (augA9)                           | lind            |  35.517 |     95.730 | 1 (0.000) → 2 (12.433) → 3 (25.600)  |
| AUG-A9 (augA9)                           | orbisDirector   |   8.683 |     82.917 | 1 (0.000) → 2 (1.350) → 3 (5.100)    |
| AUG-A9 (augA9)                           | orbisStrikeLead |   5.183 |    132.154 | 1 (0.000)                            |
| AUG-A9 (augA9)                           | paragon         |  15.433 |    103.672 | 1 (0.000) → 2 (3.100) → 3 (9.267)    |
| AUG-A9 (augA9)                           | scrapMech       |  18.683 |    101.695 | 1 (0.000) → 2 (4.767) → 3 (11.933)   |
| AUG-A9 (augA9)                           | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (1.683) → 3 (5.767)    |
| AUG-A9 (augA9)                           | twin            |  21.433 |     97.978 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| AUG-A9 (augA9)                           | twin_echo       |   2.600 |    184.615 | 1 (0.000)                            |
| Laser ciągły (beam)                      | goliat          |       ∞ |     13.602 | 1 (0.000) → 2 (45.633) → 3 (92.833)  |
| Laser ciągły (beam)                      | infernex        |       ∞ |     13.592 | 1 (0.000) → 2 (50.433) → 3 (102.333) |
| Laser ciągły (beam)                      | kane            |       ∞ |     13.033 | 1 (0.000) → 2 (50.333) → 3 (102.233) |
| Laser ciągły (beam)                      | lind            |       ∞ |      7.700 | 1 (0.000) → 2 (158.933)              |
| Laser ciągły (beam)                      | orbisDirector   |  50.633 |     14.220 | 1 (0.000) → 2 (15.583) → 3 (34.283)  |
| Laser ciągły (beam)                      | orbisStrikeLead |  48.183 |     14.217 | 1 (0.000)                            |
| Laser ciągły (beam)                      | paragon         |       ∞ |     11.533 | 1 (0.000) → 2 (38.783) → 3 (80.983)  |
| Laser ciągły (beam)                      | scrapMech       |       ∞ |     14.992 | 1 (0.000) → 2 (47.783) → 3 (88.433)  |
| Laser ciągły (beam)                      | securityChief   |  95.183 |      9.455 | 1 (0.000) → 2 (20.283) → 3 (43.683)  |
| Laser ciągły (beam)                      | twin            |       ∞ |     13.058 | 1 (0.000) → 2 (52.583) → 3 (107.133) |
| Laser ciągły (beam)                      | twin_echo       |  33.683 |     14.250 | 1 (0.000)                            |
| Blaster (blaster)                        | goliat          |  26.017 |     73.030 | 1 (0.000) → 2 (6.517) → 3 (16.017)   |
| Blaster (blaster)                        | infernex        |  26.350 |     79.696 | 1 (0.000) → 2 (6.850) → 3 (16.350)   |
| Blaster (blaster)                        | kane            |  31.017 |     64.481 | 1 (0.000) → 2 (8.517) → 3 (18.683)   |
| Blaster (blaster)                        | lind            |  53.683 |     63.334 | 1 (0.000) → 2 (23.517) → 3 (40.850)  |
| Blaster (blaster)                        | orbisDirector   |  10.850 |     66.359 | 1 (0.000) → 2 (1.350) → 3 (6.017)    |
| Blaster (blaster)                        | orbisStrikeLead |   6.683 |    102.494 | 1 (0.000)                            |
| Blaster (blaster)                        | paragon         |  21.350 |     74.941 | 1 (0.000) → 2 (5.850) → 3 (14.017)   |
| Blaster (blaster)                        | scrapMech       |  23.683 |     80.225 | 1 (0.000) → 2 (6.350) → 3 (15.850)   |
| Blaster (blaster)                        | securityChief   |  11.183 |     80.477 | 1 (0.000) → 2 (1.850) → 3 (6.517)    |
| Blaster (blaster)                        | twin            |  29.183 |     71.959 | 1 (0.000) → 2 (8.517) → 3 (19.183)   |
| Blaster (blaster)                        | twin_echo       |   4.183 |    114.741 | 1 (0.000)                            |
| Granatnik kasetowy (clusterLauncher)     | goliat          |  31.750 |     59.843 | 1 (0.000) → 2 (10.017) → 3 (20.500)  |
| Granatnik kasetowy (clusterLauncher)     | infernex        |  34.100 |     61.584 | 1 (0.000) → 2 (10.617) → 3 (22.517)  |
| Granatnik kasetowy (clusterLauncher)     | kane            |  34.350 |     58.224 | 1 (0.000) → 2 (11.267) → 3 (22.517)  |
| Granatnik kasetowy (clusterLauncher)     | lind            |  65.017 |     52.294 | 1 (0.000) → 2 (28.000) → 3 (51.267)  |
| Granatnik kasetowy (clusterLauncher)     | orbisDirector   |  12.933 |     55.670 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Granatnik kasetowy (clusterLauncher)     | orbisStrikeLead |  10.017 |     68.386 | 1 (0.000)                            |
| Granatnik kasetowy (clusterLauncher)     | paragon         |  26.617 |     60.113 | 1 (0.000) → 2 (8.767) → 3 (18.100)   |
| Granatnik kasetowy (clusterLauncher)     | scrapMech       |  28.767 |     66.049 | 1 (0.000) → 2 (10.017) → 3 (18.767)  |
| Granatnik kasetowy (clusterLauncher)     | securityChief   |  23.767 |     37.868 | 1 (0.000) → 2 (5.017) → 3 (10.567)   |
| Granatnik kasetowy (clusterLauncher)     | twin            |  35.567 |     59.044 | 1 (0.000) → 2 (11.267) → 3 (23.767)  |
| Granatnik kasetowy (clusterLauncher)     | twin_echo       |   7.517 |     63.858 | 1 (0.000)                            |
| Kusza magnetyczna (crossbow)             | goliat          |   8.950 |    212.291 | 1 (0.000) → 2 (2.250) → 3 (5.600)    |
| Kusza magnetyczna (crossbow)             | infernex        |   8.950 |    234.637 | 1 (0.000) → 2 (2.250) → 3 (5.600)    |
| Kusza magnetyczna (crossbow)             | kane            |  10.067 |    198.675 | 1 (0.000) → 2 (3.367) → 3 (6.717)    |
| Kusza magnetyczna (crossbow)             | lind            |  12.300 |    276.423 | 1 (0.000) → 2 (3.367) → 3 (7.833)    |
| Kusza magnetyczna (crossbow)             | orbisDirector   |   2.250 |    320.000 | 1 (0.000) → 2 (0.017) → 3 (1.133)    |
| Kusza magnetyczna (crossbow)             | orbisStrikeLead |   2.250 |    304.444 | 1 (0.000)                            |
| Kusza magnetyczna (crossbow)             | paragon         |   5.600 |    285.714 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | scrapMech       |   7.833 |    242.553 | 1 (0.000) → 2 (2.250) → 3 (5.600)    |
| Kusza magnetyczna (crossbow)             | securityChief   |   4.483 |    200.743 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | twin            |  10.067 |    208.609 | 1 (0.000) → 2 (2.250) → 3 (5.600)    |
| Kusza magnetyczna (crossbow)             | twin_echo       |   1.133 |    423.529 | 1 (0.000)                            |
| Granat EMP (emp)                         | goliat          |       ∞ |      8.383 | 1 (0.000) → 2 (75.767)               |
| Granat EMP (emp)                         | infernex        |       ∞ |      8.325 | 1 (0.000) → 2 (84.767)               |
| Granat EMP (emp)                         | kane            |       ∞ |      8.375 | 1 (0.000) → 2 (80.267)               |
| Granat EMP (emp)                         | lind            |       ∞ |      7.625 | 1 (0.000) → 2 (155.267)              |
| Granat EMP (emp)                         | orbisDirector   |  87.767 |      8.204 | 1 (0.000) → 2 (29.267) → 3 (60.767)  |
| Granat EMP (emp)                         | orbisStrikeLead |  80.267 |      8.534 | 1 (0.000)                            |
| Granat EMP (emp)                         | paragon         |       ∞ |      8.417 | 1 (0.000) → 2 (65.267)               |
| Granat EMP (emp)                         | scrapMech       |       ∞ |      8.392 | 1 (0.000) → 2 (84.767)               |
| Granat EMP (emp)                         | securityChief   |       ∞ |      6.333 | 1 (0.000) → 2 (36.767) → 3 (75.767)  |
| Granat EMP (emp)                         | twin            |       ∞ |      8.325 | 1 (0.000) → 2 (84.767)               |
| Granat EMP (emp)                         | twin_echo       |  56.267 |      8.531 | 1 (0.000)                            |
| FAMAS-F3 (famasF3)                       | goliat          |  13.017 |    145.967 | 1 (0.000) → 2 (2.150) → 3 (7.350)    |
| FAMAS-F3 (famasF3)                       | infernex        |  13.217 |    158.890 | 1 (0.000) → 2 (2.350) → 3 (7.550)    |
| FAMAS-F3 (famasF3)                       | kane            |  15.917 |    125.654 | 1 (0.000) → 2 (4.250) → 3 (10.250)   |
| FAMAS-F3 (famasF3)                       | lind            |  24.950 |    136.273 | 1 (0.000) → 2 (9.650) → 3 (18.883)   |
| FAMAS-F3 (famasF3)                       | orbisDirector   |   7.150 |    100.699 | 1 (0.000) → 2 (0.817) → 3 (4.050)    |
| FAMAS-F3 (famasF3)                       | orbisStrikeLead |   2.283 |    300.000 | 1 (0.000)                            |
| FAMAS-F3 (famasF3)                       | paragon         |  12.483 |    128.171 | 1 (0.000) → 2 (1.817) → 3 (7.083)    |
| FAMAS-F3 (famasF3)                       | scrapMech       |  12.817 |    148.244 | 1 (0.000) → 2 (2.150) → 3 (7.283)    |
| FAMAS-F3 (famasF3)                       | securityChief   |   7.550 |    119.205 | 1 (0.000) → 2 (1.017) → 3 (4.450)    |
| FAMAS-F3 (famasF3)                       | twin            |  13.483 |    155.748 | 1 (0.000) → 2 (2.350) → 3 (7.550)    |
| FAMAS-F3 (famasF3)                       | twin_echo       |   1.550 |    309.677 | 1 (0.000)                            |
| Pędnik (kineticScatter)                  | goliat          |  23.800 |     79.832 | 1 (0.000) → 2 (6.467) → 3 (15.133)   |
| Pędnik (kineticScatter)                  | infernex        |  26.733 |     78.554 | 1 (0.000) → 2 (7.183) → 3 (16.567)   |
| Pędnik (kineticScatter)                  | kane            |  26.017 |     76.874 | 1 (0.000) → 2 (8.617) → 3 (17.283)   |
| Pędnik (kineticScatter)                  | lind            |  51.367 |     66.191 | 1 (0.000) → 2 (22.367) → 3 (39.050)  |
| Pędnik (kineticScatter)                  | orbisDirector   |   9.333 |     77.143 | 1 (0.000) → 2 (2.167) → 3 (5.750)    |
| Pędnik (kineticScatter)                  | orbisStrikeLead |   7.183 |     95.360 | 1 (0.000)                            |
| Pędnik (kineticScatter)                  | paragon         |  20.933 |     76.433 | 1 (0.000) → 2 (5.750) → 3 (13.700)   |
| Pędnik (kineticScatter)                  | scrapMech       |  22.367 |     84.948 | 1 (0.000) → 2 (6.467) → 3 (15.133)   |
| Pędnik (kineticScatter)                  | securityChief   |  20.217 |     44.518 | 1 (0.000) → 2 (2.883) → 3 (7.183)    |
| Pędnik (kineticScatter)                  | twin            |  28.167 |     74.556 | 1 (0.000) → 2 (7.900) → 3 (18.783)   |
| Pędnik (kineticScatter)                  | twin_echo       |   5.033 |     95.364 | 1 (0.000)                            |
| Krosno (loom)                            | goliat          |  40.783 |     46.588 | 1 (0.000) → 2 (11.850) → 3 (25.950)  |
| Krosno (loom)                            | infernex        |  44.483 |     47.209 | 1 (0.000) → 2 (13.717) → 3 (29.283)  |
| Krosno (loom)                            | kane            |  44.117 |     45.334 | 1 (0.000) → 2 (14.083) → 3 (29.283)  |
| Krosno (loom)                            | lind            |  81.583 |     41.675 | 1 (0.000) → 2 (32.617) → 3 (61.550)  |
| Krosno (loom)                            | orbisDirector   |  14.083 |     51.124 | 1 (0.000) → 2 (2.950) → 3 (8.517)    |
| Krosno (loom)                            | orbisStrikeLead |  13.350 |     51.311 | 1 (0.000)                            |
| Krosno (loom)                            | paragon         |  34.850 |     45.911 | 1 (0.000) → 2 (10.383) → 3 (22.983)  |
| Krosno (loom)                            | scrapMech       |  35.583 |     53.396 | 1 (0.000) → 2 (11.850) → 3 (23.717)  |
| Krosno (loom)                            | securityChief   |  20.383 |     44.154 | 1 (0.000) → 2 (5.183) → 3 (13.717)   |
| Krosno (loom)                            | twin            |  47.450 |     44.257 | 1 (0.000) → 2 (14.083) → 3 (31.150)  |
| Krosno (loom)                            | twin_echo       |   8.517 |     56.360 | 1 (0.000)                            |
| M260 (m260)                              | goliat          |  17.850 |    106.443 | 1 (0.000) → 2 (3.850) → 3 (10.850)   |
| M260 (m260)                              | infernex        |  19.017 |    110.429 | 1 (0.000) → 2 (4.183) → 3 (11.600)   |
| M260 (m260)                              | kane            |  19.683 |    101.609 | 1 (0.000) → 2 (5.183) → 3 (12.433)   |
| M260 (m260)                              | lind            |  34.100 |     99.707 | 1 (0.000) → 2 (12.350) → 3 (25.017)  |
| M260 (m260)                              | orbisDirector   |   6.100 |    118.033 | 1 (0.000) → 2 (1.433) → 3 (3.850)    |
| M260 (m260)                              | orbisStrikeLead |   4.017 |    170.539 | 1 (0.000)                            |
| M260 (m260)                              | paragon         |  13.683 |    116.931 | 1 (0.000) → 2 (3.267) → 3 (9.850)    |
| M260 (m260)                              | scrapMech       |  17.100 |    111.111 | 1 (0.000) → 2 (3.517) → 3 (10.433)   |
| M260 (m260)                              | securityChief   |   9.600 |     93.750 | 1 (0.000) → 2 (1.850) → 3 (4.683)    |
| M260 (m260)                              | twin            |  19.767 |    106.239 | 1 (0.000) → 2 (4.600) → 3 (12.350)   |
| M260 (m260)                              | twin_echo       |   2.850 |    168.421 | 1 (0.000)                            |
| Paralaksa (parallax)                     | goliat          |  15.817 |    120.126 | 1 (0.000) → 2 (4.717) → 3 (10.267)   |
| Paralaksa (parallax)                     | infernex        |  17.667 |    118.868 | 1 (0.000) → 2 (5.333) → 3 (11.500)   |
| Paralaksa (parallax)                     | kane            |  17.283 |    115.718 | 1 (0.000) → 2 (5.950) → 3 (11.733)   |
| Paralaksa (parallax)                     | lind            |  29.900 |    113.712 | 1 (0.000) → 2 (11.733) → 3 (22.267)  |
| Paralaksa (parallax)                     | orbisDirector   |   7.183 |    100.232 | 1 (0.000) → 2 (1.867) → 3 (4.717)    |
| Paralaksa (parallax)                     | orbisStrikeLead |   4.950 |    138.384 | 1 (0.000)                            |
| Paralaksa (parallax)                     | paragon         |  13.583 |    117.791 | 1 (0.000) → 2 (4.100) → 3 (9.267)    |
| Paralaksa (parallax)                     | scrapMech       |  14.817 |    128.234 | 1 (0.000) → 2 (4.100) → 3 (9.650)    |
| Paralaksa (parallax)                     | securityChief   |   8.417 |    106.931 | 1 (0.000) → 2 (2.250) → 3 (5.567)    |
| Paralaksa (parallax)                     | twin            |  18.517 |    113.411 | 1 (0.000) → 2 (5.950) → 3 (12.350)   |
| Paralaksa (parallax)                     | twin_echo       |   3.483 |    137.799 | 1 (0.000)                            |
| Pistolet (pistol)                        | goliat          |  26.517 |     71.653 | 1 (0.000) → 2 (7.517) → 3 (17.017)   |
| Pistolet (pistol)                        | infernex        |  29.267 |     71.754 | 1 (0.000) → 2 (8.017) → 3 (19.267)   |
| Pistolet (pistol)                        | kane            |  29.767 |     67.189 | 1 (0.000) → 2 (10.267) → 3 (20.017)  |
| Pistolet (pistol)                        | lind            |  55.267 |     61.520 | 1 (0.000) → 2 (23.267) → 3 (40.767)  |
| Pistolet (pistol)                        | orbisDirector   |   8.767 |     82.129 | 1 (0.000) → 2 (1.767) → 3 (5.767)    |
| Pistolet (pistol)                        | orbisStrikeLead |   7.767 |     88.197 | 1 (0.000)                            |
| Pistolet (pistol)                        | paragon         |  22.267 |     71.856 | 1 (0.000) → 2 (5.517) → 3 (14.017)   |
| Pistolet (pistol)                        | scrapMech       |  23.767 |     79.944 | 1 (0.000) → 2 (7.267) → 3 (16.517)   |
| Pistolet (pistol)                        | securityChief   |  13.267 |     67.839 | 1 (0.000) → 2 (2.267) → 3 (7.767)    |
| Pistolet (pistol)                        | twin            |  29.767 |     70.549 | 1 (0.000) → 2 (8.017) → 3 (19.767)   |
| Pistolet (pistol)                        | twin_echo       |   4.767 |    100.699 | 1 (0.000)                            |
| PM-45 Szerszeń (pm45)                    | goliat          |  52.317 |     36.317 | 1 (0.000) → 2 (16.317) → 3 (34.783)  |
| PM-45 Szerszeń (pm45)                    | infernex        |  57.983 |     36.217 | 1 (0.000) → 2 (17.383) → 3 (37.217)  |
| PM-45 Szerszeń (pm45)                    | kane            |  61.083 |     32.742 | 1 (0.000) → 2 (19.417) → 3 (40.317)  |
| PM-45 Szerszeń (pm45)                    | lind            | 108.283 |     31.399 | 1 (0.000) → 2 (46.117) → 3 (84.150)  |
| PM-45 Szerszeń (pm45)                    | orbisDirector   |  20.217 |     35.614 | 1 (0.000) → 2 (4.983) → 3 (13.350)   |
| PM-45 Szerszeń (pm45)                    | orbisStrikeLead |  16.983 |     40.334 | 1 (0.000)                            |
| PM-45 Szerszeń (pm45)                    | paragon         |  52.583 |     30.428 | 1 (0.000) → 2 (13.750) → 3 (31.017)  |
| PM-45 Szerszeń (pm45)                    | scrapMech       |  46.783 |     40.613 | 1 (0.000) → 2 (16.717) → 3 (32.083)  |
| PM-45 Szerszeń (pm45)                    | securityChief   |  25.483 |     35.317 | 1 (0.000) → 2 (7.283) → 3 (16.983)   |
| PM-45 Szerszeń (pm45)                    | twin            |  61.883 |     33.935 | 1 (0.000) → 2 (19.683) → 3 (40.183)  |
| PM-45 Szerszeń (pm45)                    | twin_echo       |  11.183 |     42.921 | 1 (0.000)                            |
| Łuk impulsowy (pulseBow)                 | goliat          |  19.417 |     97.854 | 1 (0.000) → 2 (6.217) → 3 (12.817)   |
| Łuk impulsowy (pulseBow)                 | infernex        |  19.417 |    108.155 | 1 (0.000) → 2 (6.217) → 3 (12.817)   |
| Łuk impulsowy (pulseBow)                 | kane            |  20.517 |     97.482 | 1 (0.000) → 2 (7.317) → 3 (13.917)   |
| Łuk impulsowy (pulseBow)                 | lind            |  31.517 |    107.879 | 1 (0.000) → 2 (12.817) → 3 (23.817)  |
| Łuk impulsowy (pulseBow)                 | orbisDirector   |   8.417 |     85.545 | 1 (0.000) → 2 (2.917) → 3 (6.217)    |
| Łuk impulsowy (pulseBow)                 | orbisStrikeLead |   6.217 |    110.188 | 1 (0.000)                            |
| Łuk impulsowy (pulseBow)                 | paragon         |  15.017 |    106.548 | 1 (0.000) → 2 (5.117) → 3 (10.617)   |
| Łuk impulsowy (pulseBow)                 | scrapMech       |  17.217 |    110.358 | 1 (0.000) → 2 (5.117) → 3 (11.717)   |
| Łuk impulsowy (pulseBow)                 | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (2.917) → 3 (6.217)    |
| Łuk impulsowy (pulseBow)                 | twin            |  20.517 |    102.356 | 1 (0.000) → 2 (6.217) → 3 (13.917)   |
| Łuk impulsowy (pulseBow)                 | twin_echo       |   4.017 |    119.502 | 1 (0.000)                            |
| QBZ-195 (qbz195)                         | goliat          |  20.583 |     92.308 | 1 (0.000) → 2 (4.517) → 3 (12.350)   |
| QBZ-195 (qbz195)                         | infernex        |  20.983 |    100.079 | 1 (0.000) → 2 (4.783) → 3 (12.683)   |
| QBZ-195 (qbz195)                         | kane            |  23.617 |     84.686 | 1 (0.000) → 2 (7.283) → 3 (15.317)   |
| QBZ-195 (qbz195)                         | lind            |  35.417 |     96.000 | 1 (0.000) → 2 (12.683) → 3 (26.183)  |
| QBZ-195 (qbz195)                         | orbisDirector   |   7.550 |     95.364 | 1 (0.000) → 2 (1.150) → 3 (4.717)    |
| QBZ-195 (qbz195)                         | orbisStrikeLead |   4.650 |    147.312 | 1 (0.000)                            |
| QBZ-195 (qbz195)                         | paragon         |  15.783 |    101.373 | 1 (0.000) → 2 (4.050) → 3 (10.517)   |
| QBZ-195 (qbz195)                         | scrapMech       |  18.483 |    102.795 | 1 (0.000) → 2 (4.317) → 3 (12.283)   |
| QBZ-195 (qbz195)                         | securityChief   |  10.383 |     86.677 | 1 (0.000) → 2 (1.483) → 3 (6.683)    |
| QBZ-195 (qbz195)                         | twin            |  20.983 |    100.079 | 1 (0.000) → 2 (4.850) → 3 (13.083)   |
| QBZ-195 (qbz195)                         | twin_echo       |   2.283 |    210.219 | 1 (0.000)                            |
| R-90 Dzwon (r90)                         | goliat          |  18.767 |    101.243 | 1 (0.000) → 2 (4.517) → 3 (12.017)   |
| R-90 Dzwon (r90)                         | infernex        |  18.767 |    111.901 | 1 (0.000) → 2 (4.517) → 3 (12.017)   |
| R-90 Dzwon (r90)                         | kane            |  21.017 |     95.163 | 1 (0.000) → 2 (6.767) → 3 (14.267)   |
| R-90 Dzwon (r90)                         | lind            |  32.267 |    105.372 | 1 (0.000) → 2 (11.267) → 3 (23.267)  |
| R-90 Dzwon (r90)                         | orbisDirector   |   7.517 |     95.787 | 1 (0.000) → 2 (1.517) → 3 (5.267)    |
| R-90 Dzwon (r90)                         | orbisStrikeLead |   4.517 |    151.661 | 1 (0.000)                            |
| R-90 Dzwon (r90)                         | paragon         |  14.267 |    112.150 | 1 (0.000) → 2 (3.017) → 3 (9.017)    |
| R-90 Dzwon (r90)                         | scrapMech       |  18.017 |    105.458 | 1 (0.000) → 2 (4.517) → 3 (12.017)   |
| R-90 Dzwon (r90)                         | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.517) → 3 (5.267)    |
| R-90 Dzwon (r90)                         | twin            |  21.017 |     99.921 | 1 (0.000) → 2 (4.517) → 3 (14.267)   |
| R-90 Dzwon (r90)                         | twin_echo       |   2.267 |    211.765 | 1 (0.000)                            |
| Rewolwer (revolver)                      | goliat          |  13.683 |    138.855 | 1 (0.000) → 2 (3.217) → 3 (8.450)    |
| Rewolwer (revolver)                      | infernex        |  16.250 |    129.231 | 1 (0.000) → 2 (3.750) → 3 (9.517)    |
| Rewolwer (revolver)                      | kane            |  14.217 |    140.680 | 1 (0.000) → 2 (3.750) → 3 (8.983)    |
| Rewolwer (revolver)                      | lind            |  26.717 |    127.261 | 1 (0.000) → 2 (10.583) → 3 (20.417)  |
| Rewolwer (revolver)                      | orbisDirector   |   5.350 |    134.579 | 1 (0.000) → 2 (1.083) → 3 (3.217)    |
| Rewolwer (revolver)                      | orbisStrikeLead |   3.217 |    212.953 | 1 (0.000)                            |
| Rewolwer (revolver)                      | paragon         |  10.050 |    159.204 | 1 (0.000) → 2 (2.683) → 3 (6.417)    |
| Rewolwer (revolver)                      | scrapMech       |  13.150 |    144.487 | 1 (0.000) → 2 (3.217) → 3 (8.450)    |
| Rewolwer (revolver)                      | securityChief   |   6.417 |    140.260 | 1 (0.000) → 2 (1.617) → 3 (4.283)    |
| Rewolwer (revolver)                      | twin            |  17.317 |    121.270 | 1 (0.000) → 2 (4.283) → 3 (10.583)   |
| Rewolwer (revolver)                      | twin_echo       |   2.150 |    223.256 | 1 (0.000)                            |
| M417N (rifle)                            | goliat          |  21.517 |     88.304 | 1 (0.000) → 2 (5.217) → 3 (14.017)   |
| M417N (rifle)                            | infernex        |  23.717 |     88.545 | 1 (0.000) → 2 (5.617) → 3 (14.417)   |
| M417N (rifle)                            | kane            |  26.717 |     74.860 | 1 (0.000) → 2 (8.017) → 3 (17.117)   |
| M417N (rifle)                            | lind            |  42.717 |     79.594 | 1 (0.000) → 2 (17.417) → 3 (32.417)  |
| M417N (rifle)                            | orbisDirector   |   8.717 |     82.600 | 1 (0.000) → 2 (1.417) → 3 (5.217)    |
| M417N (rifle)                            | orbisStrikeLead |   5.417 |    126.462 | 1 (0.000)                            |
| M417N (rifle)                            | paragon         |  17.917 |     89.302 | 1 (0.000) → 2 (4.717) → 3 (11.817)   |
| M417N (rifle)                            | scrapMech       |  18.117 |    104.876 | 1 (0.000) → 2 (4.917) → 3 (12.217)   |
| M417N (rifle)                            | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.817) → 3 (6.017)    |
| M417N (rifle)                            | twin            |  23.917 |     87.805 | 1 (0.000) → 2 (5.617) → 3 (14.817)   |
| M417N (rifle)                            | twin_echo       |   2.817 |    170.414 | 1 (0.000)                            |
| SCAR-X (scarX)                           | goliat          |  20.217 |     93.982 | 1 (0.000) → 2 (4.717) → 3 (13.083)   |
| SCAR-X (scarX)                           | infernex        |  22.117 |     94.951 | 1 (0.000) → 2 (5.117) → 3 (13.350)   |
| SCAR-X (scarX)                           | kane            |  24.950 |     80.160 | 1 (0.000) → 2 (7.550) → 3 (16.183)   |
| SCAR-X (scarX)                           | lind            |  36.817 |     92.349 | 1 (0.000) → 2 (13.350) → 3 (26.150)  |
| SCAR-X (scarX)                           | orbisDirector   |   8.083 |     89.072 | 1 (0.000) → 2 (1.350) → 3 (5.117)    |
| SCAR-X (scarX)                           | orbisStrikeLead |   4.983 |    137.458 | 1 (0.000)                            |
| SCAR-X (scarX)                           | paragon         |  16.850 |     94.955 | 1 (0.000) → 2 (4.317) → 3 (11.050)   |
| SCAR-X (scarX)                           | scrapMech       |  19.550 |     97.187 | 1 (0.000) → 2 (4.583) → 3 (12.950)   |
| SCAR-X (scarX)                           | securityChief   |  10.783 |     83.462 | 1 (0.000) → 2 (1.617) → 3 (7.017)    |
| SCAR-X (scarX)                           | twin            |  22.650 |     92.715 | 1 (0.000) → 2 (5.117) → 3 (13.750)   |
| SCAR-X (scarX)                           | twin_echo       |   2.550 |    188.235 | 1 (0.000)                            |
| Rozpraszacz (scatter)                    | goliat          |  20.017 |     94.921 | 1 (0.000) → 2 (5.350) → 3 (12.350)   |
| Rozpraszacz (scatter)                    | infernex        |  21.350 |     98.361 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| Rozpraszacz (scatter)                    | kane            |  24.183 |     82.702 | 1 (0.000) → 2 (7.517) → 3 (15.850)   |
| Rozpraszacz (scatter)                    | lind            |  36.683 |     92.685 | 1 (0.000) → 2 (13.683) → 3 (26.183)  |
| Rozpraszacz (scatter)                    | orbisDirector   |   8.183 |     87.984 | 1 (0.000) → 2 (2.017) → 3 (5.350)    |
| Rozpraszacz (scatter)                    | orbisStrikeLead |   5.350 |    128.037 | 1 (0.000)                            |
| Rozpraszacz (scatter)                    | paragon         |  16.517 |     96.872 | 1 (0.000) → 2 (4.017) → 3 (11.017)   |
| Rozpraszacz (scatter)                    | scrapMech       |  19.350 |     98.191 | 1 (0.000) → 2 (4.683) → 3 (12.350)   |
| Rozpraszacz (scatter)                    | securityChief   |   8.850 |    101.695 | 1 (0.000) → 2 (2.017) → 3 (5.350)    |
| Rozpraszacz (scatter)                    | twin            |  22.017 |     95.382 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| Rozpraszacz (scatter)                    | twin_echo       |   3.350 |    143.284 | 1 (0.000)                            |
| SG-8 Zawieja (sg8)                       | goliat          |  16.783 |    113.208 | 1 (0.000) → 2 (3.500) → 3 (9.983)    |
| SG-8 Zawieja (sg8)                       | infernex        |  20.183 |    104.046 | 1 (0.000) → 2 (5.317) → 3 (12.750)   |
| SG-8 Zawieja (sg8)                       | kane            |  20.183 |     99.092 | 1 (0.000) → 2 (5.317) → 3 (12.750)   |
| SG-8 Zawieja (sg8)                       | lind            |  32.833 |    103.553 | 1 (0.000) → 2 (12.117) → 3 (23.900)  |
| SG-8 Zawieja (sg8)                       | orbisDirector   |   6.267 |    114.894 | 1 (0.000) → 2 (1.283) → 3 (3.817)    |
| SG-8 Zawieja (sg8)                       | orbisStrikeLead |   3.817 |    179.476 | 1 (0.000)                            |
| SG-8 Zawieja (sg8)                       | paragon         |  15.833 |    101.053 | 1 (0.000) → 2 (3.183) → 3 (9.667)    |
| SG-8 Zawieja (sg8)                       | scrapMech       |  16.150 |    117.647 | 1 (0.000) → 2 (3.500) → 3 (9.983)    |
| SG-8 Zawieja (sg8)                       | securityChief   |   9.350 |     96.257 | 1 (0.000) → 2 (1.600) → 3 (5.633)    |
| SG-8 Zawieja (sg8)                       | twin            |  23.900 |     87.866 | 1 (0.000) → 2 (5.950) → 3 (15.833)   |
| SG-8 Zawieja (sg8)                       | twin_echo       |   2.550 |    188.235 | 1 (0.000)                            |
| Pistolet maszynowy (smg)                 | goliat          |  46.650 |     40.729 | 1 (0.000) → 2 (13.950) → 3 (30.950)  |
| Pistolet maszynowy (smg)                 | infernex        |  50.983 |     41.190 | 1 (0.000) → 2 (15.983) → 3 (33.650)  |
| Pistolet maszynowy (smg)                 | kane            |  54.783 |     36.507 | 1 (0.000) → 2 (17.883) → 3 (35.817)  |
| Pistolet maszynowy (smg)                 | lind            |  98.383 |     34.559 | 1 (0.000) → 2 (42.317) → 3 (76.583)  |
| Pistolet maszynowy (smg)                 | orbisDirector   |  18.150 |     39.669 | 1 (0.000) → 2 (4.950) → 3 (11.983)   |
| Pistolet maszynowy (smg)                 | orbisStrikeLead |  15.717 |     43.584 | 1 (0.000)                            |
| Pistolet maszynowy (smg)                 | paragon         |  39.817 |     40.184 | 1 (0.000) → 2 (11.783) → 3 (26.750)  |
| Pistolet maszynowy (smg)                 | scrapMech       |  44.550 |     42.649 | 1 (0.000) → 2 (15.717) → 3 (30.950)  |
| Pistolet maszynowy (smg)                 | securityChief   |  22.217 |     40.510 | 1 (0.000) → 2 (5.483) → 3 (13.950)   |
| Pistolet maszynowy (smg)                 | twin            |  56.883 |     36.918 | 1 (0.000) → 2 (17.950) → 3 (35.817)  |
| Pistolet maszynowy (smg)                 | twin_echo       |   9.683 |     49.570 | 1 (0.000)                            |
| Snajperka (sniper)                       | goliat          |  13.767 |    138.015 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | infernex        |  13.767 |    152.542 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | kane            |  13.767 |    145.278 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | lind            |  25.017 |    135.909 | 1 (0.000) → 2 (10.017) → 3 (18.767)  |
| Snajperka (sniper)                       | orbisDirector   |   6.267 |    114.894 | 1 (0.000) → 2 (1.267) → 3 (3.767)    |
| Snajperka (sniper)                       | orbisStrikeLead |   3.767 |    181.858 | 1 (0.000)                            |
| Snajperka (sniper)                       | paragon         |  12.517 |    127.830 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | scrapMech       |  13.767 |    138.015 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | securityChief   |   6.267 |    143.617 | 1 (0.000) → 2 (1.267) → 3 (3.767)    |
| Snajperka (sniper)                       | twin            |  16.267 |    129.098 | 1 (0.000) → 2 (5.017) → 3 (11.267)   |
| Snajperka (sniper)                       | twin_echo       |   2.517 |    190.728 | 1 (0.000)                            |
| SVD-30 (svd30)                           | goliat          |  18.933 |    100.352 | 1 (0.000) → 2 (4.633) → 3 (11.600)   |
| SVD-30 (svd30)                           | infernex        |  21.850 |     96.110 | 1 (0.000) → 2 (5.200) → 3 (13.383)   |
| SVD-30 (svd30)                           | kane            |  22.133 |     90.361 | 1 (0.000) → 2 (7.267) → 3 (14.517)   |
| SVD-30 (svd30)                           | lind            |  36.433 |     93.321 | 1 (0.000) → 2 (13.100) → 3 (25.617)  |
| SVD-30 (svd30)                           | orbisDirector   |   8.400 |     85.714 | 1 (0.000) → 2 (1.433) → 3 (5.200)    |
| SVD-30 (svd30)                           | orbisStrikeLead |   4.917 |    139.322 | 1 (0.000)                            |
| SVD-30 (svd30)                           | paragon         |  16.867 |     94.862 | 1 (0.000) → 2 (4.350) → 3 (11.033)   |
| SVD-30 (svd30)                           | scrapMech       |  17.150 |    110.787 | 1 (0.000) → 2 (4.633) → 3 (11.600)   |
| SVD-30 (svd30)                           | securityChief   |   8.683 |    103.647 | 1 (0.000) → 2 (1.717) → 3 (5.767)    |
| SVD-30 (svd30)                           | twin            |  22.417 |     93.680 | 1 (0.000) → 2 (5.200) → 3 (13.950)   |
| SVD-30 (svd30)                           | twin_echo       |   2.567 |    187.013 | 1 (0.000)                            |
| Błyskawica (chain)                       | goliat          |  49.533 |     38.358 | 1 (0.000) → 2 (5.617) → 3 (27.933)   |
| Błyskawica (chain)                       | infernex        |  54.333 |     38.650 | 1 (0.000) → 2 (6.317) → 3 (30.333)   |
| Błyskawica (chain)                       | kane            |  56.733 |     35.253 | 1 (0.000) → 2 (11.133) → 3 (32.733)  |
| Błyskawica (chain)                       | lind            |  95.133 |     35.739 | 1 (0.000) → 2 (23.133) → 3 (61.533)  |
| Błyskawica (chain)                       | orbisDirector   |  13.533 |     53.202 | 1 (0.000) → 2 (2.117) → 3 (5.617)    |
| Błyskawica (chain)                       | orbisStrikeLead |   8.450 |     81.065 | 1 (0.000)                            |
| Błyskawica (chain)                       | paragon         |  39.933 |     40.067 | 1 (0.000) → 2 (4.917) → 3 (23.133)   |
| Błyskawica (chain)                       | scrapMech       |  44.733 |     42.474 | 1 (0.000) → 2 (6.317) → 3 (25.533)   |
| Błyskawica (chain)                       | securityChief   |  15.933 |     56.485 | 1 (0.000) → 2 (2.817) → 3 (6.317)    |
| Błyskawica (chain)                       | twin            |  56.733 |     37.015 | 1 (0.000) → 2 (8.733) → 3 (32.733)   |
| Błyskawica (chain)                       | twin_echo       |   4.217 |    113.834 | 1 (0.000)                            |
| Rezonans (push)                          | goliat          | 113.433 |     16.750 | 1 (0.000) → 2 (27.033) → 3 (70.233)  |
| Rezonans (push)                          | infernex        |       ∞ |     16.392 | 1 (0.000) → 2 (31.833) → 3 (79.833)  |
| Rezonans (push)                          | kane            |       ∞ |     15.542 | 1 (0.000) → 2 (34.233) → 3 (82.233)  |
| Rezonans (push)                          | lind            |       ∞ |     13.417 | 1 (0.000) → 2 (79.833) → 3 (175.833) |
| Rezonans (push)                          | orbisDirector   |  32.033 |     22.477 | 1 (0.000) → 2 (4.217) → 3 (22.233)   |
| Rezonans (push)                          | orbisStrikeLead |  30.833 |     22.216 | 1 (0.000)                            |
| Rezonans (push)                          | paragon         |  96.233 |     16.626 | 1 (0.000) → 2 (19.833) → 3 (55.433)  |
| Rezonans (push)                          | scrapMech       |  99.033 |     19.185 | 1 (0.000) → 2 (24.633) → 3 (63.033)  |
| Rezonans (push)                          | securityChief   |  60.633 |     14.843 | 1 (0.000) → 2 (4.817) → 3 (27.033)   |
| Rezonans (push)                          | twin            |       ∞ |     15.808 | 1 (0.000) → 2 (34.233) → 3 (84.633)  |
| Rezonans (push)                          | twin_echo       |  15.033 |     31.929 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | goliat          |       ∞ |      2.917 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | infernex        |       ∞ |      2.917 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | kane            |       ∞ |      2.667 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | lind            |       ∞ |      1.833 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | orbisDirector   |       ∞ |      2.850 | 1 (0.000) → 2 (87.150)               |
| Fala uderzeniowa (shockwave)             | orbisStrikeLead |       ∞ |      2.917 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | paragon         |       ∞ |      2.917 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | scrapMech       |       ∞ |      3.250 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | securityChief   |       ∞ |      2.875 | 1 (0.000) → 2 (108.750)              |
| Fala uderzeniowa (shockwave)             | twin            |       ∞ |      2.833 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | twin_echo       |       ∞ |      2.917 | 1 (0.000)                            |
| Ostrze: combo lekkie (plasmaBlade:combo) | goliat          |  15.750 |    120.635 | 1 (0.000) → 2 (4.750) → 3 (10.250)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | infernex        |  17.083 |    122.927 | 1 (0.000) → 2 (5.083) → 3 (11.083)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | kane            |  17.583 |    113.744 | 1 (0.000) → 2 (6.083) → 3 (11.750)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | lind            |  25.417 |    133.770 | 1 (0.000) → 2 (8.750) → 3 (18.417)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | orbisDirector   |   6.917 |    104.096 | 1 (0.000) → 2 (1.750) → 3 (4.417)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | orbisStrikeLead |   5.083 |    134.754 | 1 (0.000)                            |
| Ostrze: combo lekkie (plasmaBlade:combo) | paragon         |  13.583 |    117.791 | 1 (0.000) → 2 (4.083) → 3 (9.083)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | scrapMech       |  14.917 |    127.374 | 1 (0.000) → 2 (4.250) → 3 (9.750)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | securityChief   |   8.417 |    106.931 | 1 (0.000) → 2 (2.250) → 3 (5.583)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | twin            |  19.083 |    110.044 | 1 (0.000) → 2 (5.750) → 3 (12.250)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | twin_echo       |   3.583 |    133.953 | 1 (0.000)                            |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | goliat          |  22.250 |     85.393 | 1 (0.000) → 2 (7.083) → 3 (14.667)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | infernex        |  24.000 |     87.500 | 1 (0.000) → 2 (7.667) → 3 (15.833)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | kane            |  25.167 |     79.470 | 1 (0.000) → 2 (8.833) → 3 (17.000)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | lind            |  40.333 |     84.298 | 1 (0.000) → 2 (14.083) → 3 (28.667)  |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | orbisDirector   |  10.000 |     72.000 | 1 (0.000) → 2 (3.000) → 3 (6.500)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | orbisStrikeLead |   7.667 |     89.348 | 1 (0.000)                            |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | paragon         |  19.333 |     82.759 | 1 (0.000) → 2 (6.500) → 3 (13.500)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | scrapMech       |  20.500 |     92.683 | 1 (0.000) → 2 (6.500) → 3 (14.083)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | securityChief   |  11.167 |     80.597 | 1 (0.000) → 2 (3.000) → 3 (7.083)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | twin            |  25.750 |     81.553 | 1 (0.000) → 2 (8.250) → 3 (17.000)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | twin_echo       |   5.333 |     90.000 | 1 (0.000)                            |

### Przy ścianie

| Wróg            | Ostrze TTK (s) | Moc TTK (s) | Strzelec TTK (s) | Mediana (s) | Ostrze / mediana | Moc / mediana | Strzelec / mediana | W przedziale |
| --------------- | -------------: | ----------: | ---------------: | ----------: | ---------------: | ------------: | -----------------: | ------------ |
| goliat          |         15.750 |      53.433 |           20.017 |      20.017 |            0.787 |         2.669 |              1.000 | NIE          |
| infernex        |         17.083 |      60.650 |           21.350 |      21.350 |            0.800 |         2.841 |              1.000 | NIE          |
| kane            |         17.583 |      65.433 |           24.183 |      24.183 |            0.727 |         2.706 |              1.000 | NIE          |
| lind            |         25.417 |     106.250 |           36.683 |      36.683 |            0.693 |         2.896 |              1.000 | NIE          |
| orbisDirector   |          6.917 |      15.033 |            8.183 |       8.183 |            0.845 |         1.837 |              1.000 | TAK          |
| orbisStrikeLead |          5.083 |       9.233 |            5.350 |       5.350 |            0.950 |         1.726 |              1.000 | TAK          |
| paragon         |         13.583 |      42.033 |           16.517 |      16.517 |            0.822 |         2.545 |              1.000 | NIE          |
| scrapMech       |         14.917 |      46.250 |           18.117 |      18.117 |            0.823 |         2.553 |              1.000 | NIE          |
| securityChief   |          8.417 |      22.233 |            8.850 |       8.850 |            0.951 |         2.512 |              1.000 | NIE          |
| twin            |         19.083 |      63.050 |           22.017 |      22.017 |            0.867 |         2.864 |              1.000 | NIE          |
| twin_echo       |          3.583 |       4.217 |            2.817 |       3.583 |            1.000 |         1.177 |              0.786 | TAK          |

| Wróg            | Wybrane ostrze    | Priorytet mocy (oba sloty) | Wybrana broń |
| --------------- | ----------------- | -------------------------- | ------------ |
| goliat          | plasmaBlade:combo | chain → push               | scatter      |
| infernex        | plasmaBlade:combo | chain → push               | scatter      |
| kane            | plasmaBlade:combo | chain → push               | scatter      |
| lind            | plasmaBlade:combo | chain → push               | scatter      |
| orbisDirector   | plasmaBlade:combo | chain → push               | scatter      |
| orbisStrikeLead | plasmaBlade:combo | chain → push               | scatter      |
| paragon         | plasmaBlade:combo | chain → push               | scatter      |
| scrapMech       | plasmaBlade:combo | chain → push               | rifle        |
| securityChief   | plasmaBlade:combo | chain → push               | scatter      |
| twin            | plasmaBlade:combo | chain → push               | scatter      |
| twin_echo       | plasmaBlade:combo | chain → push               | rifle        |

| Narzędzie                                | Boss            | TTK (s) | DPS (HP/s) | Wejścia w fazy (s)                   |
| ---------------------------------------- | --------------- | ------: | ---------: | ------------------------------------ |
| ACR-X (acrX)                             | goliat          |  15.917 |    119.372 | 1 (0.000) → 2 (3.717) → 3 (9.417)    |
| ACR-X (acrX)                             | infernex        |  18.867 |    111.307 | 1 (0.000) → 2 (5.067) → 3 (11.967)   |
| ACR-X (acrX)                             | kane            |  19.067 |    104.895 | 1 (0.000) → 2 (5.667) → 3 (12.367)   |
| ACR-X (acrX)                             | lind            |  30.967 |    109.795 | 1 (0.000) → 2 (11.867) → 3 (22.617)  |
| ACR-X (acrX)                             | orbisDirector   |   6.067 |    118.681 | 1 (0.000) → 2 (1.417) → 3 (3.817)    |
| ACR-X (acrX)                             | orbisStrikeLead |   4.967 |    137.919 | 1 (0.000)                            |
| ACR-X (acrX)                             | paragon         |  14.717 |    108.720 | 1 (0.000) → 2 (3.217) → 3 (9.017)    |
| ACR-X (acrX)                             | scrapMech       |  15.517 |    122.449 | 1 (0.000) → 2 (3.417) → 3 (9.317)    |
| ACR-X (acrX)                             | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.817) → 3 (5.567)    |
| ACR-X (acrX)                             | twin            |  19.767 |    106.239 | 1 (0.000) → 2 (5.567) → 3 (12.467)   |
| ACR-X (acrX)                             | twin_echo       |   2.817 |    170.414 | 1 (0.000)                            |
| AK-94 (ak94)                             | goliat          |  19.517 |     97.353 | 1 (0.000) → 2 (4.717) → 3 (11.717)   |
| AK-94 (ak94)                             | infernex        |  22.717 |     92.443 | 1 (0.000) → 2 (5.117) → 3 (13.917)   |
| AK-94 (ak94)                             | kane            |  22.717 |     88.041 | 1 (0.000) → 2 (7.517) → 3 (14.717)   |
| AK-94 (ak94)                             | lind            |  33.017 |    102.978 | 1 (0.000) → 2 (12.017) → 3 (23.917)  |
| AK-94 (ak94)                             | orbisDirector   |   8.517 |     84.540 | 1 (0.000) → 2 (1.317) → 3 (5.017)    |
| AK-94 (ak94)                             | orbisStrikeLead |   5.017 |    136.545 | 1 (0.000)                            |
| AK-94 (ak94)                             | paragon         |  14.417 |    110.983 | 1 (0.000) → 2 (2.917) → 3 (8.817)    |
| AK-94 (ak94)                             | scrapMech       |  17.517 |    108.468 | 1 (0.000) → 2 (4.517) → 3 (11.417)   |
| AK-94 (ak94)                             | securityChief   |   8.917 |    100.935 | 1 (0.000) → 2 (1.617) → 3 (5.617)    |
| AK-94 (ak94)                             | twin            |  22.917 |     91.636 | 1 (0.000) → 2 (5.117) → 3 (14.417)   |
| AK-94 (ak94)                             | twin_echo       |   2.517 |    190.728 | 1 (0.000)                            |
| AR-19 (ar19)                             | goliat          |  19.517 |     97.353 | 1 (0.000) → 2 (5.017) → 3 (12.267)   |
| AR-19 (ar19)                             | infernex        |  21.433 |     97.978 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| AR-19 (ar19)                             | kane            |  19.767 |    101.180 | 1 (0.000) → 2 (6.100) → 3 (13.100)   |
| AR-19 (ar19)                             | lind            |  35.517 |     95.730 | 1 (0.000) → 2 (12.433) → 3 (25.600)  |
| AR-19 (ar19)                             | orbisDirector   |   8.683 |     82.917 | 1 (0.000) → 2 (1.350) → 3 (5.100)    |
| AR-19 (ar19)                             | orbisStrikeLead |   5.183 |    132.154 | 1 (0.000)                            |
| AR-19 (ar19)                             | paragon         |  15.433 |    103.672 | 1 (0.000) → 2 (3.100) → 3 (9.267)    |
| AR-19 (ar19)                             | scrapMech       |  18.683 |    101.695 | 1 (0.000) → 2 (4.767) → 3 (11.933)   |
| AR-19 (ar19)                             | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (1.683) → 3 (5.767)    |
| AR-19 (ar19)                             | twin            |  21.433 |     97.978 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| AR-19 (ar19)                             | twin_echo       |   2.600 |    184.615 | 1 (0.000)                            |
| Łukomiot (arcCaster)                     | goliat          |  65.517 |     29.000 | 1 (0.000) → 2 (20.017) → 3 (42.767)  |
| Łukomiot (arcCaster)                     | infernex        |  72.517 |     28.959 | 1 (0.000) → 2 (23.267) → 3 (48.017)  |
| Łukomiot (arcCaster)                     | kane            |  70.517 |     28.362 | 1 (0.000) → 2 (21.767) → 3 (46.017)  |
| Łukomiot (arcCaster)                     | lind            |       ∞ |     18.118 | 1 (0.000) → 2 (98.767) → 3 (147.767) |
| Łukomiot (arcCaster)                     | orbisDirector   |  26.767 |     26.899 | 1 (0.000) → 2 (7.517) → 3 (18.017)   |
| Łukomiot (arcCaster)                     | orbisStrikeLead |  21.767 |     31.470 | 1 (0.000)                            |
| Łukomiot (arcCaster)                     | paragon         |  65.517 |     24.421 | 1 (0.000) → 2 (18.017) → 3 (39.017)  |
| Łukomiot (arcCaster)                     | scrapMech       |  65.517 |     29.000 | 1 (0.000) → 2 (23.267) → 3 (46.017)  |
| Łukomiot (arcCaster)                     | securityChief   |  58.267 |     15.446 | 1 (0.000) → 2 (9.267) → 3 (21.517)   |
| Łukomiot (arcCaster)                     | twin            |  72.517 |     28.959 | 1 (0.000) → 2 (23.267) → 3 (48.017)  |
| Łukomiot (arcCaster)                     | twin_echo       |  14.767 |     32.506 | 1 (0.000)                            |
| AUG-A9 (augA9)                           | goliat          |  19.517 |     97.353 | 1 (0.000) → 2 (5.017) → 3 (12.267)   |
| AUG-A9 (augA9)                           | infernex        |  21.433 |     97.978 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| AUG-A9 (augA9)                           | kane            |  19.767 |    101.180 | 1 (0.000) → 2 (6.100) → 3 (13.100)   |
| AUG-A9 (augA9)                           | lind            |  35.517 |     95.730 | 1 (0.000) → 2 (12.433) → 3 (25.600)  |
| AUG-A9 (augA9)                           | orbisDirector   |   8.683 |     82.917 | 1 (0.000) → 2 (1.350) → 3 (5.100)    |
| AUG-A9 (augA9)                           | orbisStrikeLead |   5.183 |    132.154 | 1 (0.000)                            |
| AUG-A9 (augA9)                           | paragon         |  15.433 |    103.672 | 1 (0.000) → 2 (3.100) → 3 (9.267)    |
| AUG-A9 (augA9)                           | scrapMech       |  18.683 |    101.695 | 1 (0.000) → 2 (4.767) → 3 (11.933)   |
| AUG-A9 (augA9)                           | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (1.683) → 3 (5.767)    |
| AUG-A9 (augA9)                           | twin            |  21.433 |     97.978 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| AUG-A9 (augA9)                           | twin_echo       |   2.600 |    184.615 | 1 (0.000)                            |
| Laser ciągły (beam)                      | goliat          |       ∞ |     13.602 | 1 (0.000) → 2 (45.633) → 3 (92.833)  |
| Laser ciągły (beam)                      | infernex        |       ∞ |     13.592 | 1 (0.000) → 2 (50.433) → 3 (102.333) |
| Laser ciągły (beam)                      | kane            |       ∞ |     13.033 | 1 (0.000) → 2 (50.333) → 3 (102.233) |
| Laser ciągły (beam)                      | lind            |       ∞ |      7.700 | 1 (0.000) → 2 (158.933)              |
| Laser ciągły (beam)                      | orbisDirector   |  50.633 |     14.220 | 1 (0.000) → 2 (15.583) → 3 (34.283)  |
| Laser ciągły (beam)                      | orbisStrikeLead |  48.183 |     14.217 | 1 (0.000)                            |
| Laser ciągły (beam)                      | paragon         |       ∞ |     11.533 | 1 (0.000) → 2 (38.783) → 3 (80.983)  |
| Laser ciągły (beam)                      | scrapMech       |       ∞ |     14.992 | 1 (0.000) → 2 (47.783) → 3 (88.433)  |
| Laser ciągły (beam)                      | securityChief   |  95.183 |      9.455 | 1 (0.000) → 2 (20.283) → 3 (43.683)  |
| Laser ciągły (beam)                      | twin            |       ∞ |     13.058 | 1 (0.000) → 2 (52.583) → 3 (107.133) |
| Laser ciągły (beam)                      | twin_echo       |  33.683 |     14.250 | 1 (0.000)                            |
| Blaster (blaster)                        | goliat          |  26.017 |     73.030 | 1 (0.000) → 2 (6.517) → 3 (16.017)   |
| Blaster (blaster)                        | infernex        |  26.350 |     79.696 | 1 (0.000) → 2 (6.850) → 3 (16.350)   |
| Blaster (blaster)                        | kane            |  31.017 |     64.481 | 1 (0.000) → 2 (8.517) → 3 (18.683)   |
| Blaster (blaster)                        | lind            |  53.683 |     63.334 | 1 (0.000) → 2 (23.517) → 3 (40.850)  |
| Blaster (blaster)                        | orbisDirector   |  10.850 |     66.359 | 1 (0.000) → 2 (1.350) → 3 (6.017)    |
| Blaster (blaster)                        | orbisStrikeLead |   6.683 |    102.494 | 1 (0.000)                            |
| Blaster (blaster)                        | paragon         |  21.350 |     74.941 | 1 (0.000) → 2 (5.850) → 3 (14.017)   |
| Blaster (blaster)                        | scrapMech       |  23.683 |     80.225 | 1 (0.000) → 2 (6.350) → 3 (15.850)   |
| Blaster (blaster)                        | securityChief   |  11.183 |     80.477 | 1 (0.000) → 2 (1.850) → 3 (6.517)    |
| Blaster (blaster)                        | twin            |  29.183 |     71.959 | 1 (0.000) → 2 (8.517) → 3 (19.183)   |
| Blaster (blaster)                        | twin_echo       |   4.183 |    114.741 | 1 (0.000)                            |
| Granatnik kasetowy (clusterLauncher)     | goliat          |  31.750 |     59.843 | 1 (0.000) → 2 (10.017) → 3 (20.500)  |
| Granatnik kasetowy (clusterLauncher)     | infernex        |  34.100 |     61.584 | 1 (0.000) → 2 (10.617) → 3 (22.517)  |
| Granatnik kasetowy (clusterLauncher)     | kane            |  34.350 |     58.224 | 1 (0.000) → 2 (11.267) → 3 (22.517)  |
| Granatnik kasetowy (clusterLauncher)     | lind            |  65.017 |     52.294 | 1 (0.000) → 2 (28.000) → 3 (51.267)  |
| Granatnik kasetowy (clusterLauncher)     | orbisDirector   |  12.933 |     55.670 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Granatnik kasetowy (clusterLauncher)     | orbisStrikeLead |  10.017 |     68.386 | 1 (0.000)                            |
| Granatnik kasetowy (clusterLauncher)     | paragon         |  26.617 |     60.113 | 1 (0.000) → 2 (8.767) → 3 (18.100)   |
| Granatnik kasetowy (clusterLauncher)     | scrapMech       |  28.767 |     66.049 | 1 (0.000) → 2 (10.017) → 3 (18.767)  |
| Granatnik kasetowy (clusterLauncher)     | securityChief   |  23.767 |     37.868 | 1 (0.000) → 2 (5.017) → 3 (10.567)   |
| Granatnik kasetowy (clusterLauncher)     | twin            |  35.567 |     59.044 | 1 (0.000) → 2 (11.267) → 3 (23.767)  |
| Granatnik kasetowy (clusterLauncher)     | twin_echo       |   7.517 |     63.858 | 1 (0.000)                            |
| Kusza magnetyczna (crossbow)             | goliat          |   8.950 |    212.291 | 1 (0.000) → 2 (2.250) → 3 (5.600)    |
| Kusza magnetyczna (crossbow)             | infernex        |   8.950 |    234.637 | 1 (0.000) → 2 (2.250) → 3 (5.600)    |
| Kusza magnetyczna (crossbow)             | kane            |  10.067 |    198.675 | 1 (0.000) → 2 (3.367) → 3 (6.717)    |
| Kusza magnetyczna (crossbow)             | lind            |  12.300 |    276.423 | 1 (0.000) → 2 (3.367) → 3 (7.833)    |
| Kusza magnetyczna (crossbow)             | orbisDirector   |   2.250 |    320.000 | 1 (0.000) → 2 (0.017) → 3 (1.133)    |
| Kusza magnetyczna (crossbow)             | orbisStrikeLead |   2.250 |    304.444 | 1 (0.000)                            |
| Kusza magnetyczna (crossbow)             | paragon         |   5.600 |    285.714 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | scrapMech       |   7.833 |    242.553 | 1 (0.000) → 2 (2.250) → 3 (5.600)    |
| Kusza magnetyczna (crossbow)             | securityChief   |   4.483 |    200.743 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | twin            |  10.067 |    208.609 | 1 (0.000) → 2 (2.250) → 3 (5.600)    |
| Kusza magnetyczna (crossbow)             | twin_echo       |   1.133 |    423.529 | 1 (0.000)                            |
| Granat EMP (emp)                         | goliat          |       ∞ |      8.383 | 1 (0.000) → 2 (75.767)               |
| Granat EMP (emp)                         | infernex        |       ∞ |      8.325 | 1 (0.000) → 2 (84.767)               |
| Granat EMP (emp)                         | kane            |       ∞ |      8.375 | 1 (0.000) → 2 (80.267)               |
| Granat EMP (emp)                         | lind            |       ∞ |      7.625 | 1 (0.000) → 2 (155.267)              |
| Granat EMP (emp)                         | orbisDirector   |  87.767 |      8.204 | 1 (0.000) → 2 (29.267) → 3 (60.767)  |
| Granat EMP (emp)                         | orbisStrikeLead |  80.267 |      8.534 | 1 (0.000)                            |
| Granat EMP (emp)                         | paragon         |       ∞ |      8.417 | 1 (0.000) → 2 (65.267)               |
| Granat EMP (emp)                         | scrapMech       |       ∞ |      8.392 | 1 (0.000) → 2 (84.767)               |
| Granat EMP (emp)                         | securityChief   |       ∞ |      6.333 | 1 (0.000) → 2 (36.767) → 3 (75.767)  |
| Granat EMP (emp)                         | twin            |       ∞ |      8.325 | 1 (0.000) → 2 (84.767)               |
| Granat EMP (emp)                         | twin_echo       |  56.267 |      8.531 | 1 (0.000)                            |
| FAMAS-F3 (famasF3)                       | goliat          |  13.017 |    145.967 | 1 (0.000) → 2 (2.150) → 3 (7.350)    |
| FAMAS-F3 (famasF3)                       | infernex        |  13.217 |    158.890 | 1 (0.000) → 2 (2.350) → 3 (7.550)    |
| FAMAS-F3 (famasF3)                       | kane            |  15.917 |    125.654 | 1 (0.000) → 2 (4.250) → 3 (10.250)   |
| FAMAS-F3 (famasF3)                       | lind            |  24.950 |    136.273 | 1 (0.000) → 2 (9.650) → 3 (18.883)   |
| FAMAS-F3 (famasF3)                       | orbisDirector   |   7.150 |    100.699 | 1 (0.000) → 2 (0.817) → 3 (4.050)    |
| FAMAS-F3 (famasF3)                       | orbisStrikeLead |   2.283 |    300.000 | 1 (0.000)                            |
| FAMAS-F3 (famasF3)                       | paragon         |  12.483 |    128.171 | 1 (0.000) → 2 (1.817) → 3 (7.083)    |
| FAMAS-F3 (famasF3)                       | scrapMech       |  12.817 |    148.244 | 1 (0.000) → 2 (2.150) → 3 (7.283)    |
| FAMAS-F3 (famasF3)                       | securityChief   |   7.550 |    119.205 | 1 (0.000) → 2 (1.017) → 3 (4.450)    |
| FAMAS-F3 (famasF3)                       | twin            |  13.483 |    155.748 | 1 (0.000) → 2 (2.350) → 3 (7.550)    |
| FAMAS-F3 (famasF3)                       | twin_echo       |   1.550 |    309.677 | 1 (0.000)                            |
| Pędnik (kineticScatter)                  | goliat          |  23.800 |     79.832 | 1 (0.000) → 2 (6.467) → 3 (15.133)   |
| Pędnik (kineticScatter)                  | infernex        |  26.733 |     78.554 | 1 (0.000) → 2 (7.183) → 3 (16.567)   |
| Pędnik (kineticScatter)                  | kane            |  26.017 |     76.874 | 1 (0.000) → 2 (8.617) → 3 (17.283)   |
| Pędnik (kineticScatter)                  | lind            |  51.367 |     66.191 | 1 (0.000) → 2 (22.367) → 3 (39.050)  |
| Pędnik (kineticScatter)                  | orbisDirector   |   9.333 |     77.143 | 1 (0.000) → 2 (2.167) → 3 (5.750)    |
| Pędnik (kineticScatter)                  | orbisStrikeLead |   7.183 |     95.360 | 1 (0.000)                            |
| Pędnik (kineticScatter)                  | paragon         |  20.933 |     76.433 | 1 (0.000) → 2 (5.750) → 3 (13.700)   |
| Pędnik (kineticScatter)                  | scrapMech       |  22.367 |     84.948 | 1 (0.000) → 2 (6.467) → 3 (15.133)   |
| Pędnik (kineticScatter)                  | securityChief   |  20.217 |     44.518 | 1 (0.000) → 2 (2.883) → 3 (7.183)    |
| Pędnik (kineticScatter)                  | twin            |  28.167 |     74.556 | 1 (0.000) → 2 (7.900) → 3 (18.783)   |
| Pędnik (kineticScatter)                  | twin_echo       |   5.033 |     95.364 | 1 (0.000)                            |
| Krosno (loom)                            | goliat          |  40.783 |     46.588 | 1 (0.000) → 2 (11.850) → 3 (25.950)  |
| Krosno (loom)                            | infernex        |  44.483 |     47.209 | 1 (0.000) → 2 (13.717) → 3 (29.283)  |
| Krosno (loom)                            | kane            |  44.117 |     45.334 | 1 (0.000) → 2 (14.083) → 3 (29.283)  |
| Krosno (loom)                            | lind            |  81.583 |     41.675 | 1 (0.000) → 2 (32.617) → 3 (61.550)  |
| Krosno (loom)                            | orbisDirector   |  14.083 |     51.124 | 1 (0.000) → 2 (2.950) → 3 (8.517)    |
| Krosno (loom)                            | orbisStrikeLead |  13.350 |     51.311 | 1 (0.000)                            |
| Krosno (loom)                            | paragon         |  34.850 |     45.911 | 1 (0.000) → 2 (10.383) → 3 (22.983)  |
| Krosno (loom)                            | scrapMech       |  35.583 |     53.396 | 1 (0.000) → 2 (11.850) → 3 (23.717)  |
| Krosno (loom)                            | securityChief   |  20.383 |     44.154 | 1 (0.000) → 2 (5.183) → 3 (13.717)   |
| Krosno (loom)                            | twin            |  47.450 |     44.257 | 1 (0.000) → 2 (14.083) → 3 (31.150)  |
| Krosno (loom)                            | twin_echo       |   8.517 |     56.360 | 1 (0.000)                            |
| M260 (m260)                              | goliat          |  17.850 |    106.443 | 1 (0.000) → 2 (3.850) → 3 (10.850)   |
| M260 (m260)                              | infernex        |  19.017 |    110.429 | 1 (0.000) → 2 (4.183) → 3 (11.600)   |
| M260 (m260)                              | kane            |  19.683 |    101.609 | 1 (0.000) → 2 (5.183) → 3 (12.433)   |
| M260 (m260)                              | lind            |  34.100 |     99.707 | 1 (0.000) → 2 (12.350) → 3 (25.017)  |
| M260 (m260)                              | orbisDirector   |   6.100 |    118.033 | 1 (0.000) → 2 (1.433) → 3 (3.850)    |
| M260 (m260)                              | orbisStrikeLead |   4.017 |    170.539 | 1 (0.000)                            |
| M260 (m260)                              | paragon         |  13.683 |    116.931 | 1 (0.000) → 2 (3.267) → 3 (9.850)    |
| M260 (m260)                              | scrapMech       |  17.100 |    111.111 | 1 (0.000) → 2 (3.517) → 3 (10.433)   |
| M260 (m260)                              | securityChief   |   9.600 |     93.750 | 1 (0.000) → 2 (1.850) → 3 (4.683)    |
| M260 (m260)                              | twin            |  19.767 |    106.239 | 1 (0.000) → 2 (4.600) → 3 (12.350)   |
| M260 (m260)                              | twin_echo       |   2.850 |    168.421 | 1 (0.000)                            |
| Paralaksa (parallax)                     | goliat          |  15.817 |    120.126 | 1 (0.000) → 2 (4.717) → 3 (10.267)   |
| Paralaksa (parallax)                     | infernex        |  17.667 |    118.868 | 1 (0.000) → 2 (5.333) → 3 (11.500)   |
| Paralaksa (parallax)                     | kane            |  17.283 |    115.718 | 1 (0.000) → 2 (5.950) → 3 (11.733)   |
| Paralaksa (parallax)                     | lind            |  29.900 |    113.712 | 1 (0.000) → 2 (11.733) → 3 (22.267)  |
| Paralaksa (parallax)                     | orbisDirector   |   7.183 |    100.232 | 1 (0.000) → 2 (1.867) → 3 (4.717)    |
| Paralaksa (parallax)                     | orbisStrikeLead |   4.950 |    138.384 | 1 (0.000)                            |
| Paralaksa (parallax)                     | paragon         |  13.583 |    117.791 | 1 (0.000) → 2 (4.100) → 3 (9.267)    |
| Paralaksa (parallax)                     | scrapMech       |  14.817 |    128.234 | 1 (0.000) → 2 (4.100) → 3 (9.650)    |
| Paralaksa (parallax)                     | securityChief   |   8.417 |    106.931 | 1 (0.000) → 2 (2.250) → 3 (5.567)    |
| Paralaksa (parallax)                     | twin            |  18.517 |    113.411 | 1 (0.000) → 2 (5.950) → 3 (12.350)   |
| Paralaksa (parallax)                     | twin_echo       |   3.483 |    137.799 | 1 (0.000)                            |
| Pistolet (pistol)                        | goliat          |  26.517 |     71.653 | 1 (0.000) → 2 (7.517) → 3 (17.017)   |
| Pistolet (pistol)                        | infernex        |  29.267 |     71.754 | 1 (0.000) → 2 (8.017) → 3 (19.267)   |
| Pistolet (pistol)                        | kane            |  29.767 |     67.189 | 1 (0.000) → 2 (10.267) → 3 (20.017)  |
| Pistolet (pistol)                        | lind            |  55.267 |     61.520 | 1 (0.000) → 2 (23.267) → 3 (40.767)  |
| Pistolet (pistol)                        | orbisDirector   |   8.767 |     82.129 | 1 (0.000) → 2 (1.767) → 3 (5.767)    |
| Pistolet (pistol)                        | orbisStrikeLead |   7.767 |     88.197 | 1 (0.000)                            |
| Pistolet (pistol)                        | paragon         |  22.267 |     71.856 | 1 (0.000) → 2 (5.517) → 3 (14.017)   |
| Pistolet (pistol)                        | scrapMech       |  23.767 |     79.944 | 1 (0.000) → 2 (7.267) → 3 (16.517)   |
| Pistolet (pistol)                        | securityChief   |  13.267 |     67.839 | 1 (0.000) → 2 (2.267) → 3 (7.767)    |
| Pistolet (pistol)                        | twin            |  29.767 |     70.549 | 1 (0.000) → 2 (8.017) → 3 (19.767)   |
| Pistolet (pistol)                        | twin_echo       |   4.767 |    100.699 | 1 (0.000)                            |
| PM-45 Szerszeń (pm45)                    | goliat          |  52.317 |     36.317 | 1 (0.000) → 2 (16.317) → 3 (34.783)  |
| PM-45 Szerszeń (pm45)                    | infernex        |  57.983 |     36.217 | 1 (0.000) → 2 (17.383) → 3 (37.217)  |
| PM-45 Szerszeń (pm45)                    | kane            |  61.083 |     32.742 | 1 (0.000) → 2 (19.417) → 3 (40.317)  |
| PM-45 Szerszeń (pm45)                    | lind            | 108.283 |     31.399 | 1 (0.000) → 2 (46.117) → 3 (84.150)  |
| PM-45 Szerszeń (pm45)                    | orbisDirector   |  20.217 |     35.614 | 1 (0.000) → 2 (4.983) → 3 (13.350)   |
| PM-45 Szerszeń (pm45)                    | orbisStrikeLead |  16.983 |     40.334 | 1 (0.000)                            |
| PM-45 Szerszeń (pm45)                    | paragon         |  52.583 |     30.428 | 1 (0.000) → 2 (13.750) → 3 (31.017)  |
| PM-45 Szerszeń (pm45)                    | scrapMech       |  46.783 |     40.613 | 1 (0.000) → 2 (16.717) → 3 (32.083)  |
| PM-45 Szerszeń (pm45)                    | securityChief   |  25.483 |     35.317 | 1 (0.000) → 2 (7.283) → 3 (16.983)   |
| PM-45 Szerszeń (pm45)                    | twin            |  61.883 |     33.935 | 1 (0.000) → 2 (19.683) → 3 (40.183)  |
| PM-45 Szerszeń (pm45)                    | twin_echo       |  11.183 |     42.921 | 1 (0.000)                            |
| Łuk impulsowy (pulseBow)                 | goliat          |  19.417 |     97.854 | 1 (0.000) → 2 (6.217) → 3 (12.817)   |
| Łuk impulsowy (pulseBow)                 | infernex        |  19.417 |    108.155 | 1 (0.000) → 2 (6.217) → 3 (12.817)   |
| Łuk impulsowy (pulseBow)                 | kane            |  20.517 |     97.482 | 1 (0.000) → 2 (7.317) → 3 (13.917)   |
| Łuk impulsowy (pulseBow)                 | lind            |  31.517 |    107.879 | 1 (0.000) → 2 (12.817) → 3 (23.817)  |
| Łuk impulsowy (pulseBow)                 | orbisDirector   |   8.417 |     85.545 | 1 (0.000) → 2 (2.917) → 3 (6.217)    |
| Łuk impulsowy (pulseBow)                 | orbisStrikeLead |   6.217 |    110.188 | 1 (0.000)                            |
| Łuk impulsowy (pulseBow)                 | paragon         |  15.017 |    106.548 | 1 (0.000) → 2 (5.117) → 3 (10.617)   |
| Łuk impulsowy (pulseBow)                 | scrapMech       |  17.217 |    110.358 | 1 (0.000) → 2 (5.117) → 3 (11.717)   |
| Łuk impulsowy (pulseBow)                 | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (2.917) → 3 (6.217)    |
| Łuk impulsowy (pulseBow)                 | twin            |  20.517 |    102.356 | 1 (0.000) → 2 (6.217) → 3 (13.917)   |
| Łuk impulsowy (pulseBow)                 | twin_echo       |   4.017 |    119.502 | 1 (0.000)                            |
| QBZ-195 (qbz195)                         | goliat          |  20.583 |     92.308 | 1 (0.000) → 2 (4.517) → 3 (12.350)   |
| QBZ-195 (qbz195)                         | infernex        |  20.983 |    100.079 | 1 (0.000) → 2 (4.783) → 3 (12.683)   |
| QBZ-195 (qbz195)                         | kane            |  23.617 |     84.686 | 1 (0.000) → 2 (7.283) → 3 (15.317)   |
| QBZ-195 (qbz195)                         | lind            |  35.417 |     96.000 | 1 (0.000) → 2 (12.683) → 3 (26.183)  |
| QBZ-195 (qbz195)                         | orbisDirector   |   7.550 |     95.364 | 1 (0.000) → 2 (1.150) → 3 (4.717)    |
| QBZ-195 (qbz195)                         | orbisStrikeLead |   4.650 |    147.312 | 1 (0.000)                            |
| QBZ-195 (qbz195)                         | paragon         |  15.783 |    101.373 | 1 (0.000) → 2 (4.050) → 3 (10.517)   |
| QBZ-195 (qbz195)                         | scrapMech       |  18.483 |    102.795 | 1 (0.000) → 2 (4.317) → 3 (12.283)   |
| QBZ-195 (qbz195)                         | securityChief   |  10.383 |     86.677 | 1 (0.000) → 2 (1.483) → 3 (6.683)    |
| QBZ-195 (qbz195)                         | twin            |  20.983 |    100.079 | 1 (0.000) → 2 (4.850) → 3 (13.083)   |
| QBZ-195 (qbz195)                         | twin_echo       |   2.283 |    210.219 | 1 (0.000)                            |
| R-90 Dzwon (r90)                         | goliat          |  18.767 |    101.243 | 1 (0.000) → 2 (4.517) → 3 (12.017)   |
| R-90 Dzwon (r90)                         | infernex        |  18.767 |    111.901 | 1 (0.000) → 2 (4.517) → 3 (12.017)   |
| R-90 Dzwon (r90)                         | kane            |  21.017 |     95.163 | 1 (0.000) → 2 (6.767) → 3 (14.267)   |
| R-90 Dzwon (r90)                         | lind            |  32.267 |    105.372 | 1 (0.000) → 2 (11.267) → 3 (23.267)  |
| R-90 Dzwon (r90)                         | orbisDirector   |   7.517 |     95.787 | 1 (0.000) → 2 (1.517) → 3 (5.267)    |
| R-90 Dzwon (r90)                         | orbisStrikeLead |   4.517 |    151.661 | 1 (0.000)                            |
| R-90 Dzwon (r90)                         | paragon         |  14.267 |    112.150 | 1 (0.000) → 2 (3.017) → 3 (9.017)    |
| R-90 Dzwon (r90)                         | scrapMech       |  18.017 |    105.458 | 1 (0.000) → 2 (4.517) → 3 (12.017)   |
| R-90 Dzwon (r90)                         | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.517) → 3 (5.267)    |
| R-90 Dzwon (r90)                         | twin            |  21.017 |     99.921 | 1 (0.000) → 2 (4.517) → 3 (14.267)   |
| R-90 Dzwon (r90)                         | twin_echo       |   2.267 |    211.765 | 1 (0.000)                            |
| Rewolwer (revolver)                      | goliat          |  13.683 |    138.855 | 1 (0.000) → 2 (3.217) → 3 (8.450)    |
| Rewolwer (revolver)                      | infernex        |  16.250 |    129.231 | 1 (0.000) → 2 (3.750) → 3 (9.517)    |
| Rewolwer (revolver)                      | kane            |  14.217 |    140.680 | 1 (0.000) → 2 (3.750) → 3 (8.983)    |
| Rewolwer (revolver)                      | lind            |  26.717 |    127.261 | 1 (0.000) → 2 (10.583) → 3 (20.417)  |
| Rewolwer (revolver)                      | orbisDirector   |   5.350 |    134.579 | 1 (0.000) → 2 (1.083) → 3 (3.217)    |
| Rewolwer (revolver)                      | orbisStrikeLead |   3.217 |    212.953 | 1 (0.000)                            |
| Rewolwer (revolver)                      | paragon         |  10.050 |    159.204 | 1 (0.000) → 2 (2.683) → 3 (6.417)    |
| Rewolwer (revolver)                      | scrapMech       |  13.150 |    144.487 | 1 (0.000) → 2 (3.217) → 3 (8.450)    |
| Rewolwer (revolver)                      | securityChief   |   6.417 |    140.260 | 1 (0.000) → 2 (1.617) → 3 (4.283)    |
| Rewolwer (revolver)                      | twin            |  17.317 |    121.270 | 1 (0.000) → 2 (4.283) → 3 (10.583)   |
| Rewolwer (revolver)                      | twin_echo       |   2.150 |    223.256 | 1 (0.000)                            |
| M417N (rifle)                            | goliat          |  21.517 |     88.304 | 1 (0.000) → 2 (5.217) → 3 (14.017)   |
| M417N (rifle)                            | infernex        |  23.717 |     88.545 | 1 (0.000) → 2 (5.617) → 3 (14.417)   |
| M417N (rifle)                            | kane            |  26.717 |     74.860 | 1 (0.000) → 2 (8.017) → 3 (17.117)   |
| M417N (rifle)                            | lind            |  42.717 |     79.594 | 1 (0.000) → 2 (17.417) → 3 (32.417)  |
| M417N (rifle)                            | orbisDirector   |   8.717 |     82.600 | 1 (0.000) → 2 (1.417) → 3 (5.217)    |
| M417N (rifle)                            | orbisStrikeLead |   5.417 |    126.462 | 1 (0.000)                            |
| M417N (rifle)                            | paragon         |  17.917 |     89.302 | 1 (0.000) → 2 (4.717) → 3 (11.817)   |
| M417N (rifle)                            | scrapMech       |  18.117 |    104.876 | 1 (0.000) → 2 (4.917) → 3 (12.217)   |
| M417N (rifle)                            | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.817) → 3 (6.017)    |
| M417N (rifle)                            | twin            |  23.917 |     87.805 | 1 (0.000) → 2 (5.617) → 3 (14.817)   |
| M417N (rifle)                            | twin_echo       |   2.817 |    170.414 | 1 (0.000)                            |
| SCAR-X (scarX)                           | goliat          |  20.217 |     93.982 | 1 (0.000) → 2 (4.717) → 3 (13.083)   |
| SCAR-X (scarX)                           | infernex        |  22.117 |     94.951 | 1 (0.000) → 2 (5.117) → 3 (13.350)   |
| SCAR-X (scarX)                           | kane            |  24.950 |     80.160 | 1 (0.000) → 2 (7.550) → 3 (16.183)   |
| SCAR-X (scarX)                           | lind            |  36.817 |     92.349 | 1 (0.000) → 2 (13.350) → 3 (26.150)  |
| SCAR-X (scarX)                           | orbisDirector   |   8.083 |     89.072 | 1 (0.000) → 2 (1.350) → 3 (5.117)    |
| SCAR-X (scarX)                           | orbisStrikeLead |   4.983 |    137.458 | 1 (0.000)                            |
| SCAR-X (scarX)                           | paragon         |  16.850 |     94.955 | 1 (0.000) → 2 (4.317) → 3 (11.050)   |
| SCAR-X (scarX)                           | scrapMech       |  19.550 |     97.187 | 1 (0.000) → 2 (4.583) → 3 (12.950)   |
| SCAR-X (scarX)                           | securityChief   |  10.783 |     83.462 | 1 (0.000) → 2 (1.617) → 3 (7.017)    |
| SCAR-X (scarX)                           | twin            |  22.650 |     92.715 | 1 (0.000) → 2 (5.117) → 3 (13.750)   |
| SCAR-X (scarX)                           | twin_echo       |   2.550 |    188.235 | 1 (0.000)                            |
| Rozpraszacz (scatter)                    | goliat          |  20.017 |     94.921 | 1 (0.000) → 2 (5.350) → 3 (12.350)   |
| Rozpraszacz (scatter)                    | infernex        |  21.350 |     98.361 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| Rozpraszacz (scatter)                    | kane            |  24.183 |     82.702 | 1 (0.000) → 2 (7.517) → 3 (15.850)   |
| Rozpraszacz (scatter)                    | lind            |  36.683 |     92.685 | 1 (0.000) → 2 (13.683) → 3 (26.183)  |
| Rozpraszacz (scatter)                    | orbisDirector   |   8.183 |     87.984 | 1 (0.000) → 2 (2.017) → 3 (5.350)    |
| Rozpraszacz (scatter)                    | orbisStrikeLead |   5.350 |    128.037 | 1 (0.000)                            |
| Rozpraszacz (scatter)                    | paragon         |  16.517 |     96.872 | 1 (0.000) → 2 (4.017) → 3 (11.017)   |
| Rozpraszacz (scatter)                    | scrapMech       |  19.350 |     98.191 | 1 (0.000) → 2 (4.683) → 3 (12.350)   |
| Rozpraszacz (scatter)                    | securityChief   |   8.850 |    101.695 | 1 (0.000) → 2 (2.017) → 3 (5.350)    |
| Rozpraszacz (scatter)                    | twin            |  22.017 |     95.382 | 1 (0.000) → 2 (5.350) → 3 (13.017)   |
| Rozpraszacz (scatter)                    | twin_echo       |   3.350 |    143.284 | 1 (0.000)                            |
| SG-8 Zawieja (sg8)                       | goliat          |  16.783 |    113.208 | 1 (0.000) → 2 (3.500) → 3 (9.983)    |
| SG-8 Zawieja (sg8)                       | infernex        |  20.183 |    104.046 | 1 (0.000) → 2 (5.317) → 3 (12.750)   |
| SG-8 Zawieja (sg8)                       | kane            |  20.183 |     99.092 | 1 (0.000) → 2 (5.317) → 3 (12.750)   |
| SG-8 Zawieja (sg8)                       | lind            |  32.833 |    103.553 | 1 (0.000) → 2 (12.117) → 3 (23.900)  |
| SG-8 Zawieja (sg8)                       | orbisDirector   |   6.267 |    114.894 | 1 (0.000) → 2 (1.283) → 3 (3.817)    |
| SG-8 Zawieja (sg8)                       | orbisStrikeLead |   3.817 |    179.476 | 1 (0.000)                            |
| SG-8 Zawieja (sg8)                       | paragon         |  15.833 |    101.053 | 1 (0.000) → 2 (3.183) → 3 (9.667)    |
| SG-8 Zawieja (sg8)                       | scrapMech       |  16.150 |    117.647 | 1 (0.000) → 2 (3.500) → 3 (9.983)    |
| SG-8 Zawieja (sg8)                       | securityChief   |   9.350 |     96.257 | 1 (0.000) → 2 (1.600) → 3 (5.633)    |
| SG-8 Zawieja (sg8)                       | twin            |  23.900 |     87.866 | 1 (0.000) → 2 (5.950) → 3 (15.833)   |
| SG-8 Zawieja (sg8)                       | twin_echo       |   2.550 |    188.235 | 1 (0.000)                            |
| Pistolet maszynowy (smg)                 | goliat          |  46.650 |     40.729 | 1 (0.000) → 2 (13.950) → 3 (30.950)  |
| Pistolet maszynowy (smg)                 | infernex        |  50.983 |     41.190 | 1 (0.000) → 2 (15.983) → 3 (33.650)  |
| Pistolet maszynowy (smg)                 | kane            |  54.783 |     36.507 | 1 (0.000) → 2 (17.883) → 3 (35.817)  |
| Pistolet maszynowy (smg)                 | lind            |  98.383 |     34.559 | 1 (0.000) → 2 (42.317) → 3 (76.583)  |
| Pistolet maszynowy (smg)                 | orbisDirector   |  18.150 |     39.669 | 1 (0.000) → 2 (4.950) → 3 (11.983)   |
| Pistolet maszynowy (smg)                 | orbisStrikeLead |  15.717 |     43.584 | 1 (0.000)                            |
| Pistolet maszynowy (smg)                 | paragon         |  39.817 |     40.184 | 1 (0.000) → 2 (11.783) → 3 (26.750)  |
| Pistolet maszynowy (smg)                 | scrapMech       |  44.550 |     42.649 | 1 (0.000) → 2 (15.717) → 3 (30.950)  |
| Pistolet maszynowy (smg)                 | securityChief   |  22.217 |     40.510 | 1 (0.000) → 2 (5.483) → 3 (13.950)   |
| Pistolet maszynowy (smg)                 | twin            |  56.883 |     36.918 | 1 (0.000) → 2 (17.950) → 3 (35.817)  |
| Pistolet maszynowy (smg)                 | twin_echo       |   9.683 |     49.570 | 1 (0.000)                            |
| Snajperka (sniper)                       | goliat          |  13.767 |    138.015 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | infernex        |  13.767 |    152.542 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | kane            |  13.767 |    145.278 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | lind            |  25.017 |    135.909 | 1 (0.000) → 2 (10.017) → 3 (18.767)  |
| Snajperka (sniper)                       | orbisDirector   |   6.267 |    114.894 | 1 (0.000) → 2 (1.267) → 3 (3.767)    |
| Snajperka (sniper)                       | orbisStrikeLead |   3.767 |    181.858 | 1 (0.000)                            |
| Snajperka (sniper)                       | paragon         |  12.517 |    127.830 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | scrapMech       |  13.767 |    138.015 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | securityChief   |   6.267 |    143.617 | 1 (0.000) → 2 (1.267) → 3 (3.767)    |
| Snajperka (sniper)                       | twin            |  16.267 |    129.098 | 1 (0.000) → 2 (5.017) → 3 (11.267)   |
| Snajperka (sniper)                       | twin_echo       |   2.517 |    190.728 | 1 (0.000)                            |
| SVD-30 (svd30)                           | goliat          |  18.933 |    100.352 | 1 (0.000) → 2 (4.633) → 3 (11.600)   |
| SVD-30 (svd30)                           | infernex        |  21.850 |     96.110 | 1 (0.000) → 2 (5.200) → 3 (13.383)   |
| SVD-30 (svd30)                           | kane            |  22.133 |     90.361 | 1 (0.000) → 2 (7.267) → 3 (14.517)   |
| SVD-30 (svd30)                           | lind            |  36.433 |     93.321 | 1 (0.000) → 2 (13.100) → 3 (25.617)  |
| SVD-30 (svd30)                           | orbisDirector   |   8.400 |     85.714 | 1 (0.000) → 2 (1.433) → 3 (5.200)    |
| SVD-30 (svd30)                           | orbisStrikeLead |   4.917 |    139.322 | 1 (0.000)                            |
| SVD-30 (svd30)                           | paragon         |  16.867 |     94.862 | 1 (0.000) → 2 (4.350) → 3 (11.033)   |
| SVD-30 (svd30)                           | scrapMech       |  17.150 |    110.787 | 1 (0.000) → 2 (4.633) → 3 (11.600)   |
| SVD-30 (svd30)                           | securityChief   |   8.683 |    103.647 | 1 (0.000) → 2 (1.717) → 3 (5.767)    |
| SVD-30 (svd30)                           | twin            |  22.417 |     93.680 | 1 (0.000) → 2 (5.200) → 3 (13.950)   |
| SVD-30 (svd30)                           | twin_echo       |   2.567 |    187.013 | 1 (0.000)                            |
| Błyskawica (chain)                       | goliat          |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | infernex        |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | kane            |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | lind            |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | orbisDirector   |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | orbisStrikeLead |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | paragon         |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | scrapMech       |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | securityChief   |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | twin            |       ∞ |      0.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | twin_echo       |       ∞ |      0.000 | 1 (0.000)                            |
| Rezonans (push)                          | goliat          |  53.433 |     35.558 | 1 (0.000) → 2 (5.433) → 3 (29.450)   |
| Rezonans (push)                          | infernex        |  60.650 |     34.625 | 1 (0.000) → 2 (7.850) → 3 (34.250)   |
| Rezonans (push)                          | kane            |  65.433 |     30.565 | 1 (0.000) → 2 (12.633) → 3 (39.033)  |
| Rezonans (push)                          | lind            | 106.250 |     32.000 | 1 (0.000) → 2 (24.633) → 3 (70.250)  |
| Rezonans (push)                          | orbisDirector   |  15.033 |     47.894 | 1 (0.000) → 2 (1.833) → 3 (7.000)    |
| Rezonans (push)                          | orbisStrikeLead |   9.233 |     74.188 | 1 (0.000)                            |
| Rezonans (push)                          | paragon         |  42.033 |     38.065 | 1 (0.000) → 2 (4.833) → 3 (22.850)   |
| Rezonans (push)                          | scrapMech       |  46.250 |     41.081 | 1 (0.000) → 2 (5.417) → 3 (27.050)   |
| Rezonans (push)                          | securityChief   |  22.233 |     40.480 | 1 (0.000) → 2 (2.433) → 3 (7.850)    |
| Rezonans (push)                          | twin            |  63.050 |     33.307 | 1 (0.000) → 2 (10.250) → 3 (36.650)  |
| Rezonans (push)                          | twin_echo       |   4.217 |    113.834 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | goliat          |       ∞ |      8.633 | 1 (0.000) → 2 (72.767)               |
| Fala uderzeniowa (shockwave)             | infernex        |       ∞ |      8.700 | 1 (0.000) → 2 (79.967)               |
| Fala uderzeniowa (shockwave)             | kane            |       ∞ |      8.417 | 1 (0.000) → 2 (79.967)               |
| Fala uderzeniowa (shockwave)             | lind            |       ∞ |      8.444 | 1 (0.000) → 2 (137.567)              |
| Fala uderzeniowa (shockwave)             | orbisDirector   |  87.150 |      8.262 | 1 (0.000) → 2 (25.967) → 3 (58.367)  |
| Fala uderzeniowa (shockwave)             | orbisStrikeLead |  76.367 |      8.970 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | paragon         |       ∞ |      8.667 | 1 (0.000) → 2 (61.967)               |
| Fala uderzeniowa (shockwave)             | scrapMech       |       ∞ |      9.417 | 1 (0.000) → 2 (76.350)               |
| Fala uderzeniowa (shockwave)             | securityChief   |       ∞ |      6.500 | 1 (0.000) → 2 (33.167) → 3 (72.767)  |
| Fala uderzeniowa (shockwave)             | twin            |       ∞ |      8.200 | 1 (0.000) → 2 (83.567)               |
| Fala uderzeniowa (shockwave)             | twin_echo       |  51.167 |      9.381 | 1 (0.000)                            |
| Ostrze: combo lekkie (plasmaBlade:combo) | goliat          |  15.750 |    120.635 | 1 (0.000) → 2 (4.750) → 3 (10.250)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | infernex        |  17.083 |    122.927 | 1 (0.000) → 2 (5.083) → 3 (11.083)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | kane            |  17.583 |    113.744 | 1 (0.000) → 2 (6.083) → 3 (11.750)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | lind            |  25.417 |    133.770 | 1 (0.000) → 2 (8.750) → 3 (18.417)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | orbisDirector   |   6.917 |    104.096 | 1 (0.000) → 2 (1.750) → 3 (4.417)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | orbisStrikeLead |   5.083 |    134.754 | 1 (0.000)                            |
| Ostrze: combo lekkie (plasmaBlade:combo) | paragon         |  13.583 |    117.791 | 1 (0.000) → 2 (4.083) → 3 (9.083)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | scrapMech       |  14.917 |    127.374 | 1 (0.000) → 2 (4.250) → 3 (9.750)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | securityChief   |   8.417 |    106.931 | 1 (0.000) → 2 (2.250) → 3 (5.583)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | twin            |  19.083 |    110.044 | 1 (0.000) → 2 (5.750) → 3 (12.250)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | twin_echo       |   3.583 |    133.953 | 1 (0.000)                            |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | goliat          |  22.250 |     85.393 | 1 (0.000) → 2 (7.083) → 3 (14.667)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | infernex        |  24.000 |     87.500 | 1 (0.000) → 2 (7.667) → 3 (15.833)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | kane            |  25.167 |     79.470 | 1 (0.000) → 2 (8.833) → 3 (17.000)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | lind            |  40.333 |     84.298 | 1 (0.000) → 2 (14.083) → 3 (28.667)  |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | orbisDirector   |  10.000 |     72.000 | 1 (0.000) → 2 (3.000) → 3 (6.500)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | orbisStrikeLead |   7.667 |     89.348 | 1 (0.000)                            |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | paragon         |  19.333 |     82.759 | 1 (0.000) → 2 (6.500) → 3 (13.500)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | scrapMech       |  20.500 |     92.683 | 1 (0.000) → 2 (6.500) → 3 (14.083)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | securityChief   |  11.167 |     80.597 | 1 (0.000) → 2 (3.000) → 3 (7.083)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | twin            |  25.750 |     81.553 | 1 (0.000) → 2 (8.250) → 3 (17.000)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | twin_echo       |   5.333 |     90.000 | 1 (0.000)                            |

## Wnioski

- Bramka (paczka ×5, otwarta przestrzeń): 0/53 wrogów poza przedziałem (brak). Pojedyncze TTK (informacyjnie): 49/53. Przy ścianie (informacyjnie, paczka): 7/53.
- Pojedyncze TTK jest bardzo wrażliwe na obrażenia jednego trafienia (zabójstwo w 1/60 s wobec 0,4 s ostrza); dlatego bramkę liczy paczka.
- Wynik jest liczbową podstawą decyzji o danych. Nie zastępuje playtestu 12 fal ani oceny feel.

## Meta-progres (F4)

Symulacja 5 typowych runów nowego gracza na Poziomie zagrożenia 0 (`src/balance/metaSim.ts`, `tests/unit/metaBalance.test.ts`). **Wynik: poziom 7, 5 zakupów w warsztacie** (cel bramki F4: poziom 5–8, 2–5 zakupów, pierwszy run co najmniej 1 poziom, żaden run więcej niż 3 poziomy).

Model runu: stała ścieżka przez sektor Kurogane Arms (warstwy: walka, walka, walka, elita, sklep, elita, odpoczynek, boss). `roomsCleared` to wszystkie ukończone węzły (tak liczy `RunManager`: także sklep i odpoczynek, a przy zwycięstwie boss), więc śmierć w warstwie L daje L − 1 pokoi, a zwycięstwo 8. `elitesCleared`: 0, 1, 1, 2. Zabójstwa: 6 na pokój walki, 10 na elitę, boss 1 + 4 pomocników. `elapsedS`: suma `expectedDurationS` ukończonych pokoi. Po każdym runie gracz kupuje zachłannie talenty (najtańszy dostępny węzeł, remis: id) za wszystkie wolne punkty oraz odblokowania (najtańsze dostępne), dopóki go stać.

| Run                    | Pokoje | Elity | Zabójstwa | Czas (s) |  XP | NOX | Poziom po runie | Talenty kupione | Zakupy w warsztacie          | NOX po zakupach |
| ---------------------- | -----: | ----: | --------: | -------: | --: | --: | --------------: | --------------: | ---------------------------- | --------------: |
| 1. Śmierć w warstwie 3 |      2 |     0 |        12 |      300 |  50 |  19 |               2 |               1 | —                            |              19 |
| 2. Śmierć w warstwie 5 |      4 |     1 |        28 |      660 | 140 |  51 |               3 |               1 | weapon:rifle                 |              38 |
| 3. Zwycięstwo          |      8 |     2 |        43 |     1275 | 330 | 152 |               5 |               2 | weapon:ar19, weapon:ak94     |              30 |
| 4. Śmierć w warstwie 6 |      5 |     1 |        28 |      720 | 165 |  56 |               6 |               1 | —                            |              86 |
| 5. Zwycięstwo          |      8 |     2 |        43 |     1275 | 330 | 152 |               7 |               1 | weapon:scatter, weapon:augA9 |              18 |

Nagrody za typowe zwycięstwo i śmierć w warstwie 5 na Poziomach zagrożenia 0–3 (zwycięstwo dolicza `victoryData` poza `rewardMult`):

| Poziom zagrożenia | `rewardMult` | Zwycięstwo: XP | NOX | Śmierć w warstwie 5: XP | NOX |
| ----------------: | -----------: | -------------: | --: | ----------------------: | --: |
|                 0 |            1 |            330 | 152 |                     140 |  51 |
|                 1 |         1.15 |            379 | 185 |                     161 |  59 |
|                 2 |          1.3 |            429 | 208 |                     182 |  66 |
|                 3 |         1.45 |            479 | 231 |                     203 |  74 |

## Dzielnice runów (R5d)

Typowa trasa ma osiem warstw. Czas to suma projektowych czasów pokoi. Presja to średnia suma kosztów wrogów z faktycznego planera fal dla 100 seedów r5d-0…99, na bazowym poziomie zagrożenia. Wspólny boss jest pominięty w presji.

| Dzielnica                | Czas modelowy (s) | Presja | Kredyty / zagrożenie |
| ------------------------ | ----------------: | -----: | -------------------: |
| Kurogane Arms            |              1275 |  99.42 |                    4 |
| Bulwar · Helixa Dynamics |              1275 |  90.99 |                    4 |

Wzrost presji na Bulwarze wynosi -8.5%.

## Rdzenie GEN II

| Rdzeń                 | Scenariusz                                                                      |    Bez rdzenia |     Z rdzeniem |
| --------------------- | ------------------------------------------------------------------------------- | -------------: | -------------: |
| Fala cięcia           | Dodatkowy DPS na cel poza zasięgiem ostrza, przy jednym trafieniu fali co 1.2 s |         0 HP/s |    40.000 HP/s |
| Lustro naprowadzające | Wróg strzela w blok gracza                                                      | nie modelowane | nie modelowane |
| Echo                  | Błyskawica, TTK paczki 5 × helixGuard w otwartej przestrzeni                    |        6.317 s |        4.917 s |
| Pętla zwrotna         | Błyskawica, TTK paczki 5 × helixGuard w otwartej przestrzeni                    |        6.317 s |        3.583 s |

Fala podaje górną granicę z danych ostrza plazmowego: 48 obrażeń pojedynczej fali. Cel stoi w linii lotu bez osłony. W pojedynku z Lustrem symulator pomija nadlatujące pociski. Obie moce korzystają z odnowień, energii i kolejnych zabójstw w symulacji walki.

## Synergie i implanty

Łukomiot trafia grupę trzech wrogów jednego typu stojących co metr. Oba pomiary mają ten sam układ grupy i tagi gracza.

| Dodatek          | Wróg                                            | TTK bez (s) | TTK z (s) | Zmiana TTK | DPS bez |   DPS z | Zmiana DPS |
| ---------------- | ----------------------------------------------- | ----------: | --------: | ---------: | ------: | ------: | ---------: |
| Burzownik        | 3 × gunner                                      |       0.517 |     0.517 |       0.0% | 261.290 | 261.290 |       0.0% |
| Burzownik        | 3 × executor                                    |       9.517 |     7.767 |     -18.4% |  69.352 |  84.979 |      22.5% |
| Burzownik        | 3 × assaulter                                   |       0.767 |     0.767 |       0.0% | 234.783 | 234.783 |       0.0% |
| Metronom Chóru   | 3 × executor, Łukomiot                          |       9.517 |     9.267 |      -2.6% |  69.352 |  71.223 |       2.7% |
| Metronom Chóru   | 3 × executor kolejno, Łukomiot                  |      21.517 |    18.267 |     -15.1% |  30.674 |  36.131 |      17.8% |
| Iskrownik        | 5 × executor, Łukomiot                          |      16.267 |    14.517 |     -10.8% |  67.623 |  75.775 |      12.1% |
| Detonator Helixy | executor, granat EMP                            |      24.767 |    15.767 |     -36.3% |   8.883 |  13.953 |      57.1% |
| Detonator Helixy | 3 × shielder kolejno, granatnik kasetowy        |       5.033 |     4.200 |     -16.6% |  53.642 |  64.286 |      19.8% |
| Tancerz kaset    | executor, kombo ostrza w spowolnieniu           |       1.583 |     1.417 |     -10.5% | 138.947 | 155.294 |      11.8% |
| Tancerz kaset    | 3 × gunner kolejno, kombo ostrza w spowolnieniu |       1.083 |     0.917 |     -15.4% | 124.615 | 147.273 |      18.2% |

Saper i Kocioł reaktora — nie modelowane. Pomiar pojedynczego stylu nie przełącza granatnika ani przegrzanej broni na ostrze lub moc.

Granat EMP służy do nakładania statusu. Wysoki względny wzrost z Detonatorem wynika z niskiego bazowego DPS granatu.

Łącze drużyny i Bariera przy sojuszniku — nie modelowane. Gracz walczy bez sojuszników.

Pancerz Orbis — nie modelowane. Zwykli wrogowie w pomiarze nie kontratakują, więc redukcja obrażeń gracza nie wpływa na TTK ani DPS.

Dowódca — nie modelowane. Symulator prowadzi walkę bez sojuszników i rozkazów.

Rezonans przeciążenia — nie modelowane. Przegrzanie daje energię, ale scenariusz pojedynczej broni nie wydaje jej na moce.

Strojenie Burzownika na egzekutorach: przeskok za 50% obrażeń dał +2,7% DPS. Podniesiono mnożnik do 100%. W krótkich starciach z lekkimi wrogami dodatkowe obrażenia mogą nie zmienić liczby salw.

## Decyzje i strojenie

Decyzje koordynatora, zastosowane zmiany i opcje strojenia opisuje [specyfikacja symulatora](systems/balance.md#decyzje-koordynatora-2026-11-14).

### Ograniczenie loadera nieznanych mocy

Symulator ostrzega i pomija nieobsługiwane rodzaje udostępnione przez rejestr. Obecny rejestr gry jednak waliduje wszystkie JSON-y przez powerSchema już podczas importu: rodzaj spoza jego unii przerwie import przed uruchomieniem symulatora. Pełne pomijanie surowego JSON-a z nieznanym kind wymaga zmiany loadera poza dozwolonym zakresem; do decyzji Architekta.

Ostrzeżenie: Pominięto nieobsługiwany rodzaj mocy: grab (grab).
