# Balans F2 — symulacja TTK

Data wygenerowania (UTC): 2026-12-15. Generator: `npm run balance`.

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
- Moce bez obrażeń pomijane; nieobsługiwany rodzaj mocy pomijany z ostrzeżeniem. Błędy walidacji danych gry nadal przerywają ładowanie.
- Wariant przy ścianie (0 m za celem, wall-slam w następnym kroku) jest informacyjny: nagroda za grę pozycyjną, nie część bramki. Ma osobną medianę.

## Ścieżki — TTK paczki ×5, otwarta przestrzeń (bramka)

| Wróg           | Ostrze paczki (s) | Moc paczki (s) | Strzelec paczki (s) | Mediana (s) | Ostrze / mediana | Moc / mediana | Strzelec / mediana | W przedziale |
| -------------- | ----------------: | -------------: | ------------------: | ----------: | ---------------: | ------------: | -----------------: | ------------ |
| absorber       |             3.083 |          2.100 |               1.917 |       2.100 |            1.468 |         1.000 |              0.913 | TAK          |
| assaulter      |             3.083 |          1.683 |               1.917 |       1.917 |            1.609 |         0.878 |              1.000 | TAK          |
| bastion        |             3.083 |          2.100 |               2.417 |       2.417 |            1.276 |         0.869 |              1.000 | TAK          |
| bladeDancer    |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| blinker        |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| bombDrone      |             0.917 |          0.850 |               0.917 |       0.917 |            1.000 |         0.927 |              1.000 | TAK          |
| bomber         |             1.583 |          1.683 |               1.417 |       1.583 |            1.000 |         1.063 |              0.895 | TAK          |
| broodMother    |             3.083 |          2.100 |               2.417 |       2.417 |            1.276 |         0.869 |              1.000 | TAK          |
| caller         |             1.583 |          1.683 |               1.417 |       1.583 |            1.000 |         1.063 |              0.895 | TAK          |
| carapace       |             4.917 |          9.317 |               5.317 |       5.317 |            0.925 |         1.752 |              1.000 | TAK          |
| chainer        |             3.083 |          2.100 |               1.917 |       2.100 |            1.468 |         1.000 |              0.913 | TAK          |
| chimera        |             8.250 |         21.317 |              11.017 |      11.017 |            0.749 |         1.935 |              1.000 | TAK          |
| colossus       |             3.083 |          2.100 |               2.917 |       2.917 |            1.057 |         0.720 |              1.000 | TAK          |
| crawler        |             0.917 |          0.850 |               0.917 |       0.917 |            1.000 |         0.927 |              1.000 | TAK          |
| crusher        |             3.083 |          2.100 |               2.917 |       2.917 |            1.057 |         0.720 |              1.000 | TAK          |
| drone          |             0.917 |          0.850 |               0.917 |       0.917 |            1.000 |         0.927 |              1.000 | TAK          |
| engineer       |             3.083 |          1.683 |               1.917 |       1.917 |            1.609 |         0.878 |              1.000 | TAK          |
| engineerTurret |             1.583 |          1.683 |               1.417 |       1.583 |            1.000 |         1.063 |              0.895 | TAK          |
| executor       |             8.250 |         21.317 |              11.017 |      11.017 |            0.749 |         1.935 |              1.000 | TAK          |
| flamer         |             3.083 |          1.683 |               1.917 |       1.917 |            1.609 |         0.878 |              1.000 | TAK          |
| grenadier      |             3.083 |          1.683 |               1.917 |       1.917 |            1.609 |         0.878 |              1.000 | TAK          |
| gunner         |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| hacker         |             0.917 |          0.850 |               0.917 |       0.917 |            1.000 |         0.927 |              1.000 | TAK          |
| heavyGunner    |             3.083 |          2.100 |               2.417 |       2.417 |            1.276 |         0.869 |              1.000 | TAK          |
| helixGuard     |             2.083 |          2.100 |               2.417 |       2.100 |            0.992 |         1.000 |              1.151 | TAK          |
| helixMedic     |             1.583 |          0.850 |               0.917 |       0.917 |            1.727 |         0.927 |              1.000 | TAK          |
| hunter         |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| illusionist    |             3.083 |          1.683 |               1.917 |       1.917 |            1.609 |         0.878 |              1.000 | TAK          |
| jammer         |             3.083 |          1.683 |               1.917 |       1.917 |            1.609 |         0.878 |              1.000 | TAK          |
| laserTurret    |             3.083 |          2.100 |               2.417 |       2.417 |            1.276 |         0.869 |              1.000 | TAK          |
| leaper         |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| minelayer      |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| monk           |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| mortarman      |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| netter         |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| pistolero      |             1.583 |          0.850 |               0.917 |       0.917 |            1.727 |         0.927 |              1.000 | TAK          |
| poisoner       |             1.583 |          0.850 |               0.917 |       0.917 |            1.727 |         0.927 |              1.000 | TAK          |
| ram            |             4.250 |          4.517 |               2.917 |       4.250 |            1.000 |         1.063 |              0.686 | TAK          |
| rocketeer      |             3.083 |          2.100 |               2.417 |       2.417 |            1.276 |         0.869 |              1.000 | TAK          |
| rozstrojony    |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| sentinelMech   |             8.750 |         21.317 |              11.017 |      11.017 |            0.794 |         1.935 |              1.000 | TAK          |
| shade          |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| shieldDrone    |             1.583 |          0.850 |               0.917 |       0.917 |            1.727 |         0.927 |              1.000 | TAK          |
| shielder       |             3.083 |          2.100 |               2.917 |       2.917 |            1.057 |         0.720 |              1.000 | TAK          |
| shotgunner     |             3.083 |          1.683 |               1.917 |       1.917 |            1.609 |         0.878 |              1.000 | TAK          |
| signaler       |             1.583 |          1.683 |               1.417 |       1.583 |            1.000 |         1.063 |              0.895 | TAK          |
| sniper         |             1.583 |          0.850 |               1.417 |       1.417 |            1.118 |         0.600 |              1.000 | TAK          |
| spider         |             3.083 |          1.683 |               1.917 |       1.917 |            1.609 |         0.878 |              1.000 | TAK          |
| spotter        |             1.583 |          1.683 |               1.417 |       1.583 |            1.000 |         1.063 |              0.895 | TAK          |
| swarmNest      |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |
| tunnelRat      |             1.583 |          0.850 |               0.917 |       0.917 |            1.727 |         0.927 |              1.000 | TAK          |
| turret         |             3.083 |          2.100 |               2.417 |       2.417 |            1.276 |         0.869 |              1.000 | TAK          |
| warden         |             2.083 |          1.683 |               1.417 |       1.683 |            1.238 |         1.000 |              0.842 | TAK          |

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
| carapace       |          0.917 |       0.433 |            0.683 |       0.683 |            1.341 |         0.634 |              1.000 | TAK          |
| chainer        |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| chimera        |          1.583 |       0.617 |            1.317 |       1.317 |            1.203 |         0.468 |              1.000 | NIE          |
| colossus       |          0.417 |       0.017 |            0.517 |       0.417 |            1.000 |         0.040 |              1.240 | NIE          |
| crawler        |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| crusher        |          0.417 |       0.017 |            0.517 |       0.417 |            1.000 |         0.040 |              1.240 | NIE          |
| drone          |          0.083 |       0.017 |            0.017 |       0.017 |            5.000 |         1.000 |              1.000 | NIE          |
| engineer       |          0.417 |       0.017 |            0.017 |       0.017 |           25.000 |         1.000 |              1.000 | NIE          |
| engineerTurret |          0.250 |       0.017 |            0.017 |       0.017 |           15.000 |         1.000 |              1.000 | NIE          |
| executor       |          1.583 |       0.617 |            1.317 |       1.317 |            1.203 |         0.468 |              1.000 | NIE          |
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
| sentinelMech   |          1.583 |       0.617 |            1.317 |       1.317 |            1.203 |         0.468 |              1.000 | NIE          |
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
| ACR-X (acrX)                             | helixGuard     |   0.417 |    172.800 |             2.417 |           148.966 |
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
| AK-94 (ak94)                             | helixGuard     |   0.417 |    172.800 |             2.417 |           148.966 |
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
| AR-19 (ar19)                             | helixGuard     |   0.433 |    166.154 |             2.433 |           147.945 |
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
| Łukomiot (arcCaster)                     | helixGuard     |   0.767 |     93.913 |            14.767 |            24.379 |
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
| AUG-A9 (augA9)                           | helixGuard     |   0.433 |    166.154 |             2.433 |           147.945 |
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
| Laser ciągły (beam)                      | helixGuard     |   3.533 |     20.377 |            27.033 |            13.317 |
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
| Blaster (blaster)                        | absorber       |   0.517 |    123.871 |             7.183 |            44.548 |
| Blaster (blaster)                        | assaulter      |   0.350 |    171.429 |             5.017 |            59.801 |
| Blaster (blaster)                        | bastion        |   0.517 |    135.484 |             7.183 |            48.724 |
| Blaster (blaster)                        | bladeDancer    |   0.350 |    120.000 |             5.017 |            41.860 |
| Blaster (blaster)                        | blinker        |   0.350 |    120.000 |             5.017 |            41.860 |
| Blaster (blaster)                        | bombDrone      |   0.017 |   1200.000 |             0.683 |           146.341 |
| Blaster (blaster)                        | bomber         |   0.183 |    218.182 |             2.850 |            70.175 |
| Blaster (blaster)                        | broodMother    |   0.517 |    154.839 |             7.183 |            55.684 |
| Blaster (blaster)                        | caller         |   0.183 |    218.182 |             2.850 |            70.175 |
| Blaster (blaster)                        | carapace       |   0.850 |    141.176 |            11.517 |            52.098 |
| Blaster (blaster)                        | chainer        |   0.517 |    120.000 |             7.183 |            43.155 |
| Blaster (blaster)                        | chimera        |   3.017 |     72.928 |            22.350 |            49.217 |
| Blaster (blaster)                        | colossus       |   0.683 |    131.707 |             9.350 |            48.128 |
| Blaster (blaster)                        | crawler        |   0.017 |   1080.000 |             0.683 |           131.707 |
| Blaster (blaster)                        | crusher        |   0.683 |    124.390 |             9.350 |            45.455 |
| Blaster (blaster)                        | drone          |   0.017 |   1080.000 |             0.683 |           131.707 |
| Blaster (blaster)                        | engineer       |   0.350 |    157.143 |             5.017 |            54.817 |
| Blaster (blaster)                        | engineerTurret |   0.183 |    218.182 |             2.850 |            70.175 |
| Blaster (blaster)                        | executor       |   3.017 |     72.928 |            22.350 |            49.217 |
| Blaster (blaster)                        | flamer         |   0.350 |    171.429 |             5.017 |            59.801 |
| Blaster (blaster)                        | grenadier      |   0.350 |    157.143 |             5.017 |            54.817 |
| Blaster (blaster)                        | gunner         |   0.350 |    128.571 |             5.017 |            44.850 |
| Blaster (blaster)                        | hacker         |   0.183 |    130.909 |             2.850 |            42.105 |
| Blaster (blaster)                        | heavyGunner    |   0.517 |    154.839 |             7.183 |            55.684 |
| Blaster (blaster)                        | helixGuard     |   0.517 |    139.355 |             7.183 |            50.116 |
| Blaster (blaster)                        | helixMedic     |   0.183 |    174.545 |             2.850 |            56.140 |
| Blaster (blaster)                        | hunter         |   0.350 |    137.143 |             5.017 |            47.841 |
| Blaster (blaster)                        | illusionist    |   0.350 |    157.143 |             5.017 |            54.817 |
| Blaster (blaster)                        | jammer         |   0.350 |    157.143 |             5.017 |            54.817 |
| Blaster (blaster)                        | laserTurret    |   0.517 |    154.839 |             7.183 |            55.684 |
| Blaster (blaster)                        | leaper         |   0.350 |    125.714 |             5.017 |            43.854 |
| Blaster (blaster)                        | minelayer      |   0.350 |    120.000 |             5.017 |            41.860 |
| Blaster (blaster)                        | monk           |   0.350 |    131.429 |             5.017 |            45.847 |
| Blaster (blaster)                        | mortarman      |   0.350 |    142.857 |             5.017 |            49.834 |
| Blaster (blaster)                        | netter         |   0.350 |    137.143 |             5.017 |            47.841 |
| Blaster (blaster)                        | pistolero      |   0.183 |    163.636 |             2.850 |            52.632 |
| Blaster (blaster)                        | poisoner       |   0.183 |    174.545 |             2.850 |            56.140 |
| Blaster (blaster)                        | ram            |   0.683 |    146.341 |             9.350 |            53.476 |
| Blaster (blaster)                        | rocketeer      |   0.517 |    135.484 |             7.183 |            48.724 |
| Blaster (blaster)                        | rozstrojony    |   0.350 |    128.571 |             5.017 |            44.850 |
| Blaster (blaster)                        | sentinelMech   |   3.183 |     70.681 |            24.517 |            45.887 |
| Blaster (blaster)                        | shade          |   0.350 |    142.857 |             5.017 |            49.834 |
| Blaster (blaster)                        | shieldDrone    |   0.183 |    163.636 |             2.850 |            52.632 |
| Blaster (blaster)                        | shielder       |   0.683 |    131.707 |             9.350 |            48.128 |
| Blaster (blaster)                        | shotgunner     |   0.350 |    148.571 |             5.017 |            51.827 |
| Blaster (blaster)                        | signaler       |   0.183 |    218.182 |             2.850 |            70.175 |
| Blaster (blaster)                        | sniper         |   0.183 |    190.909 |             2.850 |            61.404 |
| Blaster (blaster)                        | spider         |   0.350 |    157.143 |             5.017 |            54.817 |
| Blaster (blaster)                        | spotter        |   0.183 |    207.273 |             2.850 |            66.667 |
| Blaster (blaster)                        | swarmNest      |   0.350 |    120.000 |             5.017 |            41.860 |
| Blaster (blaster)                        | tunnelRat      |   0.183 |    141.818 |             2.850 |            45.614 |
| Blaster (blaster)                        | turret         |   0.517 |    135.484 |             7.183 |            48.724 |
| Blaster (blaster)                        | warden         |   0.350 |    128.571 |             5.017 |            44.850 |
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
| Granatnik kasetowy (clusterLauncher)     | helixGuard     |   0.517 |    139.355 |             6.767 |            53.202 |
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
| Kusza magnetyczna (crossbow)             | helixGuard     |   0.017 |   4320.000 |             4.483 |            80.297 |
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
| Granat EMP (emp)                         | helixGuard     |   8.267 |      8.710 |            50.267 |             7.162 |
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
| FAMAS-F3 (famasF3)                       | helixGuard     |   0.217 |    332.308 |             1.283 |           280.519 |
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
| M260 (m260)                              | helixGuard     |   0.433 |    166.154 |             2.433 |           147.945 |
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
| Pistolet (pistol)                        | helixGuard     |   0.517 |    139.355 |             4.767 |            75.524 |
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
| QBZ-195 (qbz195)                         | helixGuard     |   0.350 |    205.714 |             1.950 |           184.615 |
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
| Rewolwer (revolver)                      | helixGuard     |   0.017 |   4320.000 |             2.150 |           167.442 |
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
| M417N (rifle)                            | helixGuard     |   0.417 |    172.800 |             2.417 |           148.966 |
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
| SCAR-X (scarX)                           | helixGuard     |   0.417 |    172.800 |             2.550 |           141.176 |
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
| Rozpraszacz (scatter)                    | helixGuard     |   0.017 |   4320.000 |             2.683 |           134.161 |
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
| Pistolet maszynowy (smg)                 | helixGuard     |   0.617 |    116.757 |             7.583 |            47.473 |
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
| Snajperka (sniper)                       | helixGuard     |   0.017 |   4320.000 |             5.017 |            71.761 |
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
| SVD-30 (svd30)                           | helixGuard     |   0.300 |    240.000 |             2.567 |           140.260 |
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
| Błyskawica (chain)                       | absorber       |   0.433 |    147.692 |             3.767 |            84.956 |
| Błyskawica (chain)                       | assaulter      |   0.017 |   3600.000 |             1.683 |           178.218 |
| Błyskawica (chain)                       | bastion        |   0.433 |    161.538 |             3.767 |            92.920 |
| Błyskawica (chain)                       | bladeDancer    |   0.017 |   2520.000 |             1.683 |           124.752 |
| Błyskawica (chain)                       | blinker        |   0.017 |   2520.000 |             1.683 |           124.752 |
| Błyskawica (chain)                       | bombDrone      |   0.017 |   1200.000 |             1.683 |            59.406 |
| Błyskawica (chain)                       | bomber         |   0.017 |   2400.000 |             1.683 |           118.812 |
| Błyskawica (chain)                       | broodMother    |   0.433 |    184.615 |             3.767 |           106.195 |
| Błyskawica (chain)                       | caller         |   0.017 |   2400.000 |             1.683 |           118.812 |
| Błyskawica (chain)                       | carapace       |   0.433 |    276.923 |             3.767 |           159.292 |
| Błyskawica (chain)                       | chainer        |   0.433 |    143.077 |             3.767 |            82.301 |
| Błyskawica (chain)                       | chimera        |   0.850 |    258.824 |            15.783 |            69.694 |
| Błyskawica (chain)                       | colossus       |   0.433 |    207.692 |             3.767 |           119.469 |
| Błyskawica (chain)                       | crawler        |   0.017 |   1080.000 |             1.683 |            53.465 |
| Błyskawica (chain)                       | crusher        |   0.433 |    196.154 |             3.767 |           112.832 |
| Błyskawica (chain)                       | drone          |   0.017 |   1080.000 |             1.683 |            53.465 |
| Błyskawica (chain)                       | engineer       |   0.017 |   3300.000 |             1.683 |           163.366 |
| Błyskawica (chain)                       | engineerTurret |   0.017 |   2400.000 |             1.683 |           118.812 |
| Błyskawica (chain)                       | executor       |   0.850 |    258.824 |            15.783 |            69.694 |
| Błyskawica (chain)                       | flamer         |   0.017 |   3600.000 |             1.683 |           178.218 |
| Błyskawica (chain)                       | grenadier      |   0.017 |   3300.000 |             1.683 |           163.366 |
| Błyskawica (chain)                       | gunner         |   0.017 |   2700.000 |             1.683 |           133.663 |
| Błyskawica (chain)                       | hacker         |   0.017 |   1440.000 |             1.683 |            71.287 |
| Błyskawica (chain)                       | heavyGunner    |   0.433 |    184.615 |             3.767 |           106.195 |
| Błyskawica (chain)                       | helixGuard     |   0.433 |    166.154 |             3.767 |            95.575 |
| Błyskawica (chain)                       | helixMedic     |   0.017 |   1920.000 |             1.683 |            95.050 |
| Błyskawica (chain)                       | hunter         |   0.017 |   2880.000 |             1.683 |           142.574 |
| Błyskawica (chain)                       | illusionist    |   0.017 |   3300.000 |             1.683 |           163.366 |
| Błyskawica (chain)                       | jammer         |   0.017 |   3300.000 |             1.683 |           163.366 |
| Błyskawica (chain)                       | laserTurret    |   0.433 |    184.615 |             3.767 |           106.195 |
| Błyskawica (chain)                       | leaper         |   0.017 |   2640.000 |             1.683 |           130.693 |
| Błyskawica (chain)                       | minelayer      |   0.017 |   2520.000 |             1.683 |           124.752 |
| Błyskawica (chain)                       | monk           |   0.017 |   2760.000 |             1.683 |           136.634 |
| Błyskawica (chain)                       | mortarman      |   0.017 |   3000.000 |             1.683 |           148.515 |
| Błyskawica (chain)                       | netter         |   0.017 |   2880.000 |             1.683 |           142.574 |
| Błyskawica (chain)                       | pistolero      |   0.017 |   1800.000 |             1.683 |            89.109 |
| Błyskawica (chain)                       | poisoner       |   0.017 |   1920.000 |             1.683 |            95.050 |
| Błyskawica (chain)                       | ram            |   0.433 |    230.769 |             3.767 |           132.743 |
| Błyskawica (chain)                       | rocketeer      |   0.433 |    161.538 |             3.767 |            92.920 |
| Błyskawica (chain)                       | rozstrojony    |   0.017 |   2700.000 |             1.683 |           133.663 |
| Błyskawica (chain)                       | sentinelMech   |   0.850 |    264.706 |            15.783 |            71.278 |
| Błyskawica (chain)                       | shade          |   0.017 |   3000.000 |             1.683 |           148.515 |
| Błyskawica (chain)                       | shieldDrone    |   0.017 |   1800.000 |             1.683 |            89.109 |
| Błyskawica (chain)                       | shielder       |   0.433 |    207.692 |             3.767 |           119.469 |
| Błyskawica (chain)                       | shotgunner     |   0.017 |   3120.000 |             1.683 |           154.455 |
| Błyskawica (chain)                       | signaler       |   0.017 |   2400.000 |             1.683 |           118.812 |
| Błyskawica (chain)                       | sniper         |   0.017 |   2100.000 |             1.683 |           103.960 |
| Błyskawica (chain)                       | spider         |   0.017 |   3300.000 |             1.683 |           163.366 |
| Błyskawica (chain)                       | spotter        |   0.017 |   2280.000 |             1.683 |           112.871 |
| Błyskawica (chain)                       | swarmNest      |   0.017 |   2520.000 |             1.683 |           124.752 |
| Błyskawica (chain)                       | tunnelRat      |   0.017 |   1560.000 |             1.683 |            77.228 |
| Błyskawica (chain)                       | turret         |   0.433 |    161.538 |             3.767 |            92.920 |
| Błyskawica (chain)                       | warden         |   0.017 |   2700.000 |             1.683 |           133.663 |
| Pchnięcie Rezonansu (push)               | absorber       |   0.617 |    103.784 |             5.417 |            59.077 |
| Pchnięcie Rezonansu (push)               | assaulter      |   0.617 |     97.297 |             5.417 |            55.385 |
| Pchnięcie Rezonansu (push)               | bastion        |   0.617 |    113.514 |             5.417 |            64.615 |
| Pchnięcie Rezonansu (push)               | bladeDancer    |   0.617 |     68.108 |             5.417 |            38.769 |
| Pchnięcie Rezonansu (push)               | blinker        |   0.617 |     68.108 |             5.417 |            38.769 |
| Pchnięcie Rezonansu (push)               | bombDrone      |   0.017 |   1200.000 |             2.417 |            41.379 |
| Pchnięcie Rezonansu (push)               | bomber         |   0.617 |     64.865 |             5.417 |            36.923 |
| Pchnięcie Rezonansu (push)               | broodMother    |   1.217 |     65.753 |            17.433 |            22.945 |
| Pchnięcie Rezonansu (push)               | caller         |   0.617 |     64.865 |             5.417 |            36.923 |
| Pchnięcie Rezonansu (push)               | carapace       |   1.817 |     66.055 |            29.433 |            20.385 |
| Pchnięcie Rezonansu (push)               | chainer        |   0.617 |    100.541 |             5.417 |            57.231 |
| Pchnięcie Rezonansu (push)               | chimera        |   3.617 |     60.829 |            65.433 |            16.811 |
| Pchnięcie Rezonansu (push)               | colossus       |   1.217 |     73.973 |            17.433 |            25.813 |
| Pchnięcie Rezonansu (push)               | crawler        |   0.017 |   1080.000 |             2.417 |            37.241 |
| Pchnięcie Rezonansu (push)               | crusher        |   1.217 |     69.863 |            17.433 |            24.379 |
| Pchnięcie Rezonansu (push)               | drone          |   0.017 |   1080.000 |             2.417 |            37.241 |
| Pchnięcie Rezonansu (push)               | engineer       |   0.617 |     89.189 |             5.417 |            50.769 |
| Pchnięcie Rezonansu (push)               | engineerTurret |   0.617 |     64.865 |             5.417 |            36.923 |
| Pchnięcie Rezonansu (push)               | executor       |   3.617 |     60.829 |            65.433 |            16.811 |
| Pchnięcie Rezonansu (push)               | flamer         |   0.617 |     97.297 |             5.417 |            55.385 |
| Pchnięcie Rezonansu (push)               | grenadier      |   0.617 |     89.189 |             5.417 |            50.769 |
| Pchnięcie Rezonansu (push)               | gunner         |   0.617 |     72.973 |             5.417 |            41.538 |
| Pchnięcie Rezonansu (push)               | hacker         |   0.017 |   1440.000 |             2.417 |            49.655 |
| Pchnięcie Rezonansu (push)               | heavyGunner    |   1.217 |     65.753 |            17.433 |            22.945 |
| Pchnięcie Rezonansu (push)               | helixGuard     |   1.217 |     59.178 |            17.433 |            20.650 |
| Pchnięcie Rezonansu (push)               | helixMedic     |   0.017 |   1920.000 |             2.417 |            66.207 |
| Pchnięcie Rezonansu (push)               | hunter         |   0.617 |     77.838 |             5.417 |            44.308 |
| Pchnięcie Rezonansu (push)               | illusionist    |   0.617 |     89.189 |             5.417 |            50.769 |
| Pchnięcie Rezonansu (push)               | jammer         |   0.617 |     89.189 |             5.417 |            50.769 |
| Pchnięcie Rezonansu (push)               | laserTurret    |   1.217 |     65.753 |            17.433 |            22.945 |
| Pchnięcie Rezonansu (push)               | leaper         |   0.617 |     71.351 |             5.417 |            40.615 |
| Pchnięcie Rezonansu (push)               | minelayer      |   0.617 |     68.108 |             5.417 |            38.769 |
| Pchnięcie Rezonansu (push)               | monk           |   0.617 |     74.595 |             5.417 |            42.462 |
| Pchnięcie Rezonansu (push)               | mortarman      |   0.617 |     81.081 |             5.417 |            46.154 |
| Pchnięcie Rezonansu (push)               | netter         |   0.617 |     77.838 |             5.417 |            44.308 |
| Pchnięcie Rezonansu (push)               | pistolero      |   0.017 |   1800.000 |             2.417 |            62.069 |
| Pchnięcie Rezonansu (push)               | poisoner       |   0.017 |   1920.000 |             2.417 |            66.207 |
| Pchnięcie Rezonansu (push)               | ram            |   1.217 |     82.192 |            17.433 |            28.681 |
| Pchnięcie Rezonansu (push)               | rocketeer      |   0.617 |    113.514 |             5.417 |            64.615 |
| Pchnięcie Rezonansu (push)               | rozstrojony    |   0.617 |     72.973 |             5.417 |            41.538 |
| Pchnięcie Rezonansu (push)               | sentinelMech   |   3.617 |     62.212 |            65.433 |            17.193 |
| Pchnięcie Rezonansu (push)               | shade          |   0.617 |     81.081 |             5.417 |            46.154 |
| Pchnięcie Rezonansu (push)               | shieldDrone    |   0.017 |   1800.000 |             2.417 |            62.069 |
| Pchnięcie Rezonansu (push)               | shielder       |   1.217 |     73.973 |            17.433 |            25.813 |
| Pchnięcie Rezonansu (push)               | shotgunner     |   0.617 |     84.324 |             5.417 |            48.000 |
| Pchnięcie Rezonansu (push)               | signaler       |   0.617 |     64.865 |             5.417 |            36.923 |
| Pchnięcie Rezonansu (push)               | sniper         |   0.017 |   2100.000 |             2.417 |            72.414 |
| Pchnięcie Rezonansu (push)               | spider         |   0.617 |     89.189 |             5.417 |            50.769 |
| Pchnięcie Rezonansu (push)               | spotter        |   0.617 |     61.622 |             5.417 |            35.077 |
| Pchnięcie Rezonansu (push)               | swarmNest      |   0.617 |     68.108 |             5.417 |            38.769 |
| Pchnięcie Rezonansu (push)               | tunnelRat      |   0.017 |   1560.000 |             2.417 |            53.793 |
| Pchnięcie Rezonansu (push)               | turret         |   0.617 |    113.514 |             5.417 |            64.615 |
| Pchnięcie Rezonansu (push)               | warden         |   0.617 |     72.973 |             5.417 |            41.538 |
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
| Fala uderzeniowa (shockwave)             | helixGuard     |  22.350 |      3.221 |                 ∞ |             2.650 |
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
| Ostrze: combo lekkie (plasmaBlade:combo) | helixGuard     |   0.250 |    288.000 |             2.083 |           172.800 |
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
| Ostrze: ciężki atak (plasmaBlade:heavy)  | helixGuard     |   0.667 |    108.000 |             5.333 |            67.500 |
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
| helixGuard     |             2.083 |          5.417 |               2.417 |       2.417 |            0.862 |         2.241 |              1.000 | NIE          |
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
| helixGuard     |          0.250 |       0.617 |            0.017 |       0.250 |            1.000 |         2.467 |              0.067 | NIE          |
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
| Pchnięcie Rezonansu (push)   | absorber       |   0.033 |   1920.000 |             2.433 |           131.507 |
| Pchnięcie Rezonansu (push)   | assaulter      |   0.033 |   1800.000 |             2.433 |           123.288 |
| Pchnięcie Rezonansu (push)   | bastion        |   0.617 |    113.514 |             5.417 |            64.615 |
| Pchnięcie Rezonansu (push)   | bladeDancer    |   0.033 |   1260.000 |             2.433 |            86.301 |
| Pchnięcie Rezonansu (push)   | blinker        |   0.033 |   1260.000 |             2.433 |            86.301 |
| Pchnięcie Rezonansu (push)   | bombDrone      |   0.017 |   1200.000 |             2.417 |            41.379 |
| Pchnięcie Rezonansu (push)   | bomber         |   0.033 |   1200.000 |             2.433 |            82.192 |
| Pchnięcie Rezonansu (push)   | broodMother    |   0.617 |    129.730 |             5.417 |            73.846 |
| Pchnięcie Rezonansu (push)   | caller         |   0.033 |   1200.000 |             2.433 |            82.192 |
| Pchnięcie Rezonansu (push)   | carapace       |   0.633 |    189.474 |             5.433 |           110.429 |
| Pchnięcie Rezonansu (push)   | chainer        |   0.033 |   1860.000 |             2.433 |           127.397 |
| Pchnięcie Rezonansu (push)   | chimera        |   1.817 |    121.101 |            29.433 |            37.373 |
| Pchnięcie Rezonansu (push)   | colossus       |   0.617 |    145.946 |             5.417 |            83.077 |
| Pchnięcie Rezonansu (push)   | crawler        |   0.017 |   1080.000 |             2.417 |            37.241 |
| Pchnięcie Rezonansu (push)   | crusher        |   0.617 |    137.838 |             5.417 |            78.462 |
| Pchnięcie Rezonansu (push)   | drone          |   0.017 |   1080.000 |             2.417 |            37.241 |
| Pchnięcie Rezonansu (push)   | engineer       |   0.033 |   1650.000 |             2.433 |           113.014 |
| Pchnięcie Rezonansu (push)   | engineerTurret |   0.033 |   1200.000 |             2.433 |            82.192 |
| Pchnięcie Rezonansu (push)   | executor       |   1.817 |    121.101 |            29.433 |            37.373 |
| Pchnięcie Rezonansu (push)   | flamer         |   0.033 |   1800.000 |             2.433 |           123.288 |
| Pchnięcie Rezonansu (push)   | grenadier      |   0.033 |   1650.000 |             2.433 |           113.014 |
| Pchnięcie Rezonansu (push)   | gunner         |   0.033 |   1350.000 |             2.433 |            92.466 |
| Pchnięcie Rezonansu (push)   | hacker         |   0.017 |   1440.000 |             2.417 |            49.655 |
| Pchnięcie Rezonansu (push)   | heavyGunner    |   0.617 |    129.730 |             5.417 |            73.846 |
| Pchnięcie Rezonansu (push)   | helixGuard     |   0.617 |    116.757 |             5.417 |            66.462 |
| Pchnięcie Rezonansu (push)   | helixMedic     |   0.017 |   1920.000 |             2.417 |            66.207 |
| Pchnięcie Rezonansu (push)   | hunter         |   0.033 |   1440.000 |             2.433 |            98.630 |
| Pchnięcie Rezonansu (push)   | illusionist    |   0.033 |   1650.000 |             2.433 |           113.014 |
| Pchnięcie Rezonansu (push)   | jammer         |   0.033 |   1650.000 |             2.433 |           113.014 |
| Pchnięcie Rezonansu (push)   | laserTurret    |   0.617 |    129.730 |             5.417 |            73.846 |
| Pchnięcie Rezonansu (push)   | leaper         |   0.033 |   1320.000 |             2.433 |            90.411 |
| Pchnięcie Rezonansu (push)   | minelayer      |   0.033 |   1260.000 |             2.433 |            86.301 |
| Pchnięcie Rezonansu (push)   | monk           |   0.033 |   1380.000 |             2.433 |            94.521 |
| Pchnięcie Rezonansu (push)   | mortarman      |   0.033 |   1500.000 |             2.433 |           102.740 |
| Pchnięcie Rezonansu (push)   | netter         |   0.033 |   1440.000 |             2.433 |            98.630 |
| Pchnięcie Rezonansu (push)   | pistolero      |   0.017 |   1800.000 |             2.417 |            62.069 |
| Pchnięcie Rezonansu (push)   | poisoner       |   0.017 |   1920.000 |             2.417 |            66.207 |
| Pchnięcie Rezonansu (push)   | ram            |   0.617 |    162.162 |             5.417 |            92.308 |
| Pchnięcie Rezonansu (push)   | rocketeer      |   0.617 |    113.514 |             5.417 |            64.615 |
| Pchnięcie Rezonansu (push)   | rozstrojony    |   0.033 |   1350.000 |             2.433 |            92.466 |
| Pchnięcie Rezonansu (push)   | sentinelMech   |   1.817 |    123.853 |            29.433 |            38.222 |
| Pchnięcie Rezonansu (push)   | shade          |   0.033 |   1500.000 |             2.433 |           102.740 |
| Pchnięcie Rezonansu (push)   | shieldDrone    |   0.017 |   1800.000 |             2.417 |            62.069 |
| Pchnięcie Rezonansu (push)   | shielder       |   0.617 |    145.946 |             5.417 |            83.077 |
| Pchnięcie Rezonansu (push)   | shotgunner     |   0.033 |   1560.000 |             2.433 |           106.849 |
| Pchnięcie Rezonansu (push)   | signaler       |   0.033 |   1200.000 |             2.433 |            82.192 |
| Pchnięcie Rezonansu (push)   | sniper         |   0.017 |   2100.000 |             2.417 |            72.414 |
| Pchnięcie Rezonansu (push)   | spider         |   0.033 |   1650.000 |             2.433 |           113.014 |
| Pchnięcie Rezonansu (push)   | spotter        |   0.033 |   1140.000 |             2.433 |            78.082 |
| Pchnięcie Rezonansu (push)   | swarmNest      |   0.033 |   1260.000 |             2.433 |            86.301 |
| Pchnięcie Rezonansu (push)   | tunnelRat      |   0.017 |   1560.000 |             2.417 |            53.793 |
| Pchnięcie Rezonansu (push)   | turret         |   0.617 |    113.514 |             5.417 |            64.615 |
| Pchnięcie Rezonansu (push)   | warden         |   0.033 |   1350.000 |             2.433 |            92.466 |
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
| Fala uderzeniowa (shockwave) | helixGuard     |   4.367 |     16.489 |            47.567 |             7.568 |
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
| goliat          |         12.917 |      35.717 |           14.817 |      14.817 |            0.872 |         2.411 |              1.000 | NIE          |
| infernex        |         12.917 |      35.717 |           17.183 |      17.183 |            0.752 |         2.079 |              1.000 | NIE          |
| kane            |         15.083 |      47.717 |           18.417 |      18.417 |            0.819 |         2.591 |              1.000 | NIE          |
| lind            |         20.417 |      66.917 |           29.683 |      29.683 |            0.688 |         2.254 |              1.000 | NIE          |
| orbisDirector   |          6.917 |      15.917 |            8.183 |       8.183 |            0.845 |         1.945 |              1.000 | TAK          |
| orbisStrikeLead |          5.083 |       4.517 |            5.350 |       5.083 |            1.000 |         0.889 |              1.052 | TAK          |
| paragon         |          9.750 |      24.933 |           12.350 |      12.350 |            0.789 |         2.019 |              1.000 | NIE          |
| scrapMech       |         10.917 |      30.917 |           13.683 |      13.683 |            0.798 |         2.259 |              1.000 | NIE          |
| securityChief   |          8.417 |      23.717 |            8.850 |       8.850 |            0.951 |         2.680 |              1.000 | NIE          |
| twin            |         14.417 |      42.917 |           17.183 |      17.183 |            0.839 |         2.498 |              1.000 | NIE          |
| twin_echo       |          2.750 |       1.267 |            2.217 |       2.217 |            1.241 |         0.571 |              1.000 | TAK          |

| Wróg            | Wybrane ostrze    | Priorytet mocy (oba sloty) | Wybrana broń |
| --------------- | ----------------- | -------------------------- | ------------ |
| goliat          | plasmaBlade:combo | chain → push               | rifle        |
| infernex        | plasmaBlade:combo | chain → push               | scatter      |
| kane            | plasmaBlade:combo | chain → push               | rifle        |
| lind            | plasmaBlade:combo | chain → push               | scatter      |
| orbisDirector   | plasmaBlade:combo | chain → push               | scatter      |
| orbisStrikeLead | plasmaBlade:combo | chain → push               | scatter      |
| paragon         | plasmaBlade:combo | chain → push               | scatter      |
| scrapMech       | plasmaBlade:combo | chain → push               | scatter      |
| securityChief   | plasmaBlade:combo | chain → push               | scatter      |
| twin            | plasmaBlade:combo | chain → push               | scatter      |
| twin_echo       | plasmaBlade:combo | chain → push               | rifle        |

| Narzędzie                                | Boss            | TTK (s) | DPS (HP/s) | Wejścia w fazy (s)                   |
| ---------------------------------------- | --------------- | ------: | ---------: | ------------------------------------ |
| ACR-X (acrX)                             | goliat          |  13.267 |    109.296 | 1 (0.000) → 2 (2.817) → 3 (8.517)    |
| ACR-X (acrX)                             | infernex        |  13.567 |    110.565 | 1 (0.000) → 2 (2.917) → 3 (8.717)    |
| ACR-X (acrX)                             | kane            |  15.517 |    109.560 | 1 (0.000) → 2 (5.067) → 3 (10.217)   |
| ACR-X (acrX)                             | lind            |  25.267 |    102.902 | 1 (0.000) → 2 (9.317) → 3 (18.467)   |
| ACR-X (acrX)                             | orbisDirector   |   6.067 |    118.681 | 1 (0.000) → 2 (1.417) → 3 (3.817)    |
| ACR-X (acrX)                             | orbisStrikeLead |   4.967 |    137.919 | 1 (0.000)                            |
| ACR-X (acrX)                             | paragon         |  10.017 |    109.817 | 1 (0.000) → 2 (2.217) → 3 (6.367)    |
| ACR-X (acrX)                             | scrapMech       |  10.317 |    126.010 | 1 (0.000) → 2 (2.517) → 3 (6.867)    |
| ACR-X (acrX)                             | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.817) → 3 (5.567)    |
| ACR-X (acrX)                             | twin            |  14.917 |    107.263 | 1 (0.000) → 2 (3.117) → 3 (8.917)    |
| ACR-X (acrX)                             | twin_echo       |   2.217 |    171.429 | 1 (0.000)                            |
| AK-94 (ak94)                             | goliat          |  14.417 |    100.578 | 1 (0.000) → 2 (2.517) → 3 (8.417)    |
| AK-94 (ak94)                             | infernex        |  14.517 |    103.330 | 1 (0.000) → 2 (2.617) → 3 (8.517)    |
| AK-94 (ak94)                             | kane            |  17.817 |     95.416 | 1 (0.000) → 2 (5.617) → 3 (11.817)   |
| AK-94 (ak94)                             | lind            |  26.917 |     96.594 | 1 (0.000) → 2 (10.517) → 3 (20.417)  |
| AK-94 (ak94)                             | orbisDirector   |   8.517 |     84.540 | 1 (0.000) → 2 (1.317) → 3 (5.017)    |
| AK-94 (ak94)                             | orbisStrikeLead |   5.017 |    136.545 | 1 (0.000)                            |
| AK-94 (ak94)                             | paragon         |  11.917 |     92.308 | 1 (0.000) → 2 (2.017) → 3 (7.817)    |
| AK-94 (ak94)                             | scrapMech       |  13.817 |     94.089 | 1 (0.000) → 2 (2.317) → 3 (8.017)    |
| AK-94 (ak94)                             | securityChief   |   8.917 |    100.935 | 1 (0.000) → 2 (1.617) → 3 (5.617)    |
| AK-94 (ak94)                             | twin            |  15.017 |    106.548 | 1 (0.000) → 2 (2.817) → 3 (8.617)    |
| AK-94 (ak94)                             | twin_echo       |   1.917 |    198.261 | 1 (0.000)                            |
| AR-19 (ar19)                             | goliat          |  15.183 |     95.499 | 1 (0.000) → 2 (2.683) → 3 (8.767)    |
| AR-19 (ar19)                             | infernex        |  15.350 |     97.720 | 1 (0.000) → 2 (2.767) → 3 (8.850)    |
| AR-19 (ar19)                             | kane            |  19.267 |     88.235 | 1 (0.000) → 2 (5.517) → 3 (12.433)   |
| AR-19 (ar19)                             | lind            |  26.100 |     99.617 | 1 (0.000) → 2 (9.433) → 3 (19.267)   |
| AR-19 (ar19)                             | orbisDirector   |   8.683 |     82.917 | 1 (0.000) → 2 (1.350) → 3 (5.100)    |
| AR-19 (ar19)                             | orbisStrikeLead |   5.183 |    132.154 | 1 (0.000)                            |
| AR-19 (ar19)                             | paragon         |   9.850 |    111.675 | 1 (0.000) → 2 (2.100) → 3 (6.600)    |
| AR-19 (ar19)                             | scrapMech       |  12.933 |    100.515 | 1 (0.000) → 2 (2.433) → 3 (8.433)    |
| AR-19 (ar19)                             | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (1.683) → 3 (5.767)    |
| AR-19 (ar19)                             | twin            |  15.767 |    101.480 | 1 (0.000) → 2 (3.017) → 3 (9.100)    |
| AR-19 (ar19)                             | twin_echo       |   2.100 |    180.952 | 1 (0.000)                            |
| Łukomiot (arcCaster)                     | goliat          |  49.767 |     29.136 | 1 (0.000) → 2 (14.767) → 3 (32.267)  |
| Łukomiot (arcCaster)                     | infernex        |  51.517 |     29.117 | 1 (0.000) → 2 (16.267) → 3 (34.017)  |
| Łukomiot (arcCaster)                     | kane            |  60.017 |     28.325 | 1 (0.000) → 2 (18.267) → 3 (39.017)  |
| Łukomiot (arcCaster)                     | lind            | 147.767 |     17.595 | 1 (0.000) → 2 (72.267) → 3 (119.517) |
| Łukomiot (arcCaster)                     | orbisDirector   |  26.767 |     26.899 | 1 (0.000) → 2 (7.517) → 3 (18.017)   |
| Łukomiot (arcCaster)                     | orbisStrikeLead |  21.767 |     31.470 | 1 (0.000)                            |
| Łukomiot (arcCaster)                     | paragon         |  37.517 |     29.320 | 1 (0.000) → 2 (11.267) → 3 (25.267)  |
| Łukomiot (arcCaster)                     | scrapMech       |  44.267 |     29.367 | 1 (0.000) → 2 (14.767) → 3 (30.267)  |
| Łukomiot (arcCaster)                     | securityChief   |  58.267 |     15.446 | 1 (0.000) → 2 (9.267) → 3 (21.517)   |
| Łukomiot (arcCaster)                     | twin            |  55.017 |     29.082 | 1 (0.000) → 2 (16.517) → 3 (35.767)  |
| Łukomiot (arcCaster)                     | twin_echo       |  11.267 |     33.728 | 1 (0.000)                            |
| AUG-A9 (augA9)                           | goliat          |  15.183 |     95.499 | 1 (0.000) → 2 (2.683) → 3 (8.767)    |
| AUG-A9 (augA9)                           | infernex        |  15.350 |     97.720 | 1 (0.000) → 2 (2.767) → 3 (8.850)    |
| AUG-A9 (augA9)                           | kane            |  19.267 |     88.235 | 1 (0.000) → 2 (5.517) → 3 (12.433)   |
| AUG-A9 (augA9)                           | lind            |  26.100 |     99.617 | 1 (0.000) → 2 (9.433) → 3 (19.267)   |
| AUG-A9 (augA9)                           | orbisDirector   |   8.683 |     82.917 | 1 (0.000) → 2 (1.350) → 3 (5.100)    |
| AUG-A9 (augA9)                           | orbisStrikeLead |   5.183 |    132.154 | 1 (0.000)                            |
| AUG-A9 (augA9)                           | paragon         |   9.850 |    111.675 | 1 (0.000) → 2 (2.100) → 3 (6.600)    |
| AUG-A9 (augA9)                           | scrapMech       |  12.933 |    100.515 | 1 (0.000) → 2 (2.433) → 3 (8.433)    |
| AUG-A9 (augA9)                           | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (1.683) → 3 (5.767)    |
| AUG-A9 (augA9)                           | twin            |  15.767 |    101.480 | 1 (0.000) → 2 (3.017) → 3 (9.100)    |
| AUG-A9 (augA9)                           | twin_echo       |   2.100 |    180.952 | 1 (0.000)                            |
| Laser ciągły (beam)                      | goliat          | 104.383 |     13.891 | 1 (0.000) → 2 (34.083) → 3 (69.633)  |
| Laser ciągły (beam)                      | infernex        | 111.533 |     13.449 | 1 (0.000) → 2 (36.033) → 3 (73.933)  |
| Laser ciągły (beam)                      | kane            |       ∞ |     12.958 | 1 (0.000) → 2 (43.183) → 3 (85.783)  |
| Laser ciągły (beam)                      | lind            |       ∞ |      8.456 | 1 (0.000) → 2 (120.833)              |
| Laser ciągły (beam)                      | orbisDirector   |  50.633 |     14.220 | 1 (0.000) → 2 (15.583) → 3 (34.283)  |
| Laser ciągły (beam)                      | orbisStrikeLead |  48.183 |     14.217 | 1 (0.000)                            |
| Laser ciągły (beam)                      | paragon         |  83.233 |     13.216 | 1 (0.000) → 2 (26.733) → 3 (57.183)  |
| Laser ciągły (beam)                      | scrapMech       |  87.833 |     14.801 | 1 (0.000) → 2 (31.633) → 3 (59.833)  |
| Laser ciągły (beam)                      | securityChief   |  95.183 |      9.455 | 1 (0.000) → 2 (20.283) → 3 (43.683)  |
| Laser ciągły (beam)                      | twin            |       ∞ |     12.900 | 1 (0.000) → 2 (38.783) → 3 (78.633)  |
| Laser ciągły (beam)                      | twin_echo       |  24.983 |     15.210 | 1 (0.000)                            |
| Blaster (blaster)                        | goliat          |  31.350 |     46.252 | 1 (0.000) → 2 (9.350) → 3 (20.517)   |
| Blaster (blaster)                        | infernex        |  31.517 |     47.594 | 1 (0.000) → 2 (9.517) → 3 (20.683)   |
| Blaster (blaster)                        | kane            |  42.183 |     40.300 | 1 (0.000) → 2 (13.517) → 3 (28.683)  |
| Blaster (blaster)                        | lind            |  63.350 |     41.042 | 1 (0.000) → 2 (27.183) → 3 (48.183)  |
| Blaster (blaster)                        | orbisDirector   |  15.683 |     45.909 | 1 (0.000) → 2 (3.350) → 3 (9.517)    |
| Blaster (blaster)                        | orbisStrikeLead |  13.683 |     50.061 | 1 (0.000)                            |
| Blaster (blaster)                        | paragon         |  24.517 |     44.867 | 1 (0.000) → 2 (7.183) → 3 (16.350)   |
| Blaster (blaster)                        | scrapMech       |  25.017 |     51.965 | 1 (0.000) → 2 (7.683) → 3 (16.350)   |
| Blaster (blaster)                        | securityChief   |  20.517 |     43.867 | 1 (0.000) → 2 (5.183) → 3 (13.517)   |
| Blaster (blaster)                        | twin            |  35.350 |     45.262 | 1 (0.000) → 2 (9.850) → 3 (22.350)   |
| Blaster (blaster)                        | twin_echo       |   7.017 |     54.157 | 1 (0.000)                            |
| Granatnik kasetowy (clusterLauncher)     | goliat          |  24.167 |     60.000 | 1 (0.000) → 2 (7.517) → 3 (15.533)   |
| Granatnik kasetowy (clusterLauncher)     | infernex        |  25.017 |     59.960 | 1 (0.000) → 2 (7.517) → 3 (16.267)   |
| Granatnik kasetowy (clusterLauncher)     | kane            |  30.017 |     56.635 | 1 (0.000) → 2 (10.017) → 3 (19.333)  |
| Granatnik kasetowy (clusterLauncher)     | lind            |  51.267 |     50.715 | 1 (0.000) → 2 (23.767) → 3 (38.767)  |
| Granatnik kasetowy (clusterLauncher)     | orbisDirector   |  12.933 |     55.670 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Granatnik kasetowy (clusterLauncher)     | orbisStrikeLead |  10.017 |     68.386 | 1 (0.000)                            |
| Granatnik kasetowy (clusterLauncher)     | paragon         |  18.100 |     60.773 | 1 (0.000) → 2 (5.583) → 3 (12.517)   |
| Granatnik kasetowy (clusterLauncher)     | scrapMech       |  20.017 |     64.946 | 1 (0.000) → 2 (6.267) → 3 (13.767)   |
| Granatnik kasetowy (clusterLauncher)     | securityChief   |  23.767 |     37.868 | 1 (0.000) → 2 (5.017) → 3 (10.567)   |
| Granatnik kasetowy (clusterLauncher)     | twin            |  28.000 |     57.143 | 1 (0.000) → 2 (8.767) → 3 (18.767)   |
| Granatnik kasetowy (clusterLauncher)     | twin_echo       |   5.583 |     68.060 | 1 (0.000)                            |
| Kusza magnetyczna (crossbow)             | goliat          |   5.600 |    258.929 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | infernex        |   5.600 |    267.857 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | kane            |   5.600 |    303.571 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | lind            |  11.183 |    232.489 | 1 (0.000) → 2 (3.367) → 3 (7.833)    |
| Kusza magnetyczna (crossbow)             | orbisDirector   |   2.250 |    320.000 | 1 (0.000) → 2 (0.017) → 3 (1.133)    |
| Kusza magnetyczna (crossbow)             | orbisStrikeLead |   2.250 |    304.444 | 1 (0.000)                            |
| Kusza magnetyczna (crossbow)             | paragon         |   5.600 |    196.429 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | scrapMech       |   5.600 |    232.143 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | securityChief   |   4.483 |    200.743 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | twin            |   5.600 |    285.714 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | twin_echo       |   1.133 |    335.294 | 1 (0.000)                            |
| Granat EMP (emp)                         | goliat          |       ∞ |      8.304 | 1 (0.000) → 2 (57.767) → 3 (116.267) |
| Granat EMP (emp)                         | infernex        |       ∞ |      8.375 | 1 (0.000) → 2 (59.267) → 3 (119.267) |
| Granat EMP (emp)                         | kane            |       ∞ |      8.358 | 1 (0.000) → 2 (68.267)               |
| Granat EMP (emp)                         | lind            |       ∞ |      7.722 | 1 (0.000) → 2 (117.767)              |
| Granat EMP (emp)                         | orbisDirector   |  87.767 |      8.204 | 1 (0.000) → 2 (29.267) → 3 (60.767)  |
| Granat EMP (emp)                         | orbisStrikeLead |  80.267 |      8.534 | 1 (0.000)                            |
| Granat EMP (emp)                         | paragon         |       ∞ |      8.375 | 1 (0.000) → 2 (44.267) → 3 (90.767)  |
| Granat EMP (emp)                         | scrapMech       |       ∞ |      8.365 | 1 (0.000) → 2 (57.767) → 3 (108.767) |
| Granat EMP (emp)                         | securityChief   |       ∞ |      6.333 | 1 (0.000) → 2 (36.767) → 3 (75.767)  |
| Granat EMP (emp)                         | twin            |       ∞ |      8.367 | 1 (0.000) → 2 (63.767)               |
| Granat EMP (emp)                         | twin_echo       |  44.267 |      8.584 | 1 (0.000)                            |
| FAMAS-F3 (famasF3)                       | goliat          |  10.783 |    134.467 | 1 (0.000) → 2 (1.617) → 3 (6.817)    |
| FAMAS-F3 (famasF3)                       | infernex        |  12.350 |    121.457 | 1 (0.000) → 2 (1.683) → 3 (6.883)    |
| FAMAS-F3 (famasF3)                       | kane            |  15.383 |    110.509 | 1 (0.000) → 2 (3.917) → 3 (9.650)    |
| FAMAS-F3 (famasF3)                       | lind            |  21.383 |    121.590 | 1 (0.000) → 2 (7.283) → 3 (15.383)   |
| FAMAS-F3 (famasF3)                       | orbisDirector   |   7.150 |    100.699 | 1 (0.000) → 2 (0.817) → 3 (4.050)    |
| FAMAS-F3 (famasF3)                       | orbisStrikeLead |   2.283 |    300.000 | 1 (0.000)                            |
| FAMAS-F3 (famasF3)                       | paragon         |   7.750 |    141.935 | 1 (0.000) → 2 (1.283) → 3 (4.983)    |
| FAMAS-F3 (famasF3)                       | scrapMech       |   7.950 |    163.522 | 1 (0.000) → 2 (1.617) → 3 (5.183)    |
| FAMAS-F3 (famasF3)                       | securityChief   |   7.550 |    119.205 | 1 (0.000) → 2 (1.017) → 3 (4.450)    |
| FAMAS-F3 (famasF3)                       | twin            |  13.083 |    122.293 | 1 (0.000) → 2 (1.817) → 3 (7.017)    |
| FAMAS-F3 (famasF3)                       | twin_echo       |   1.217 |    312.329 | 1 (0.000)                            |
| M260 (m260)                              | goliat          |  12.433 |    116.622 | 1 (0.000) → 2 (2.933) → 3 (6.767)    |
| M260 (m260)                              | infernex        |  12.517 |    119.840 | 1 (0.000) → 2 (3.017) → 3 (6.933)    |
| M260 (m260)                              | kane            |  17.350 |     97.983 | 1 (0.000) → 2 (4.017) → 3 (10.683)   |
| M260 (m260)                              | lind            |  26.100 |     99.617 | 1 (0.000) → 2 (10.683) → 3 (19.350)  |
| M260 (m260)                              | orbisDirector   |   6.100 |    118.033 | 1 (0.000) → 2 (1.433) → 3 (3.850)    |
| M260 (m260)                              | orbisStrikeLead |   4.017 |    170.539 | 1 (0.000)                            |
| M260 (m260)                              | paragon         |  10.767 |    102.167 | 1 (0.000) → 2 (2.267) → 3 (5.517)    |
| M260 (m260)                              | scrapMech       |  11.517 |    112.880 | 1 (0.000) → 2 (2.517) → 3 (5.933)    |
| M260 (m260)                              | securityChief   |   9.600 |     93.750 | 1 (0.000) → 2 (1.850) → 3 (4.683)    |
| M260 (m260)                              | twin            |  14.100 |    113.475 | 1 (0.000) → 2 (3.183) → 3 (9.600)    |
| M260 (m260)                              | twin_echo       |   2.267 |    167.647 | 1 (0.000)                            |
| Pistolet (pistol)                        | goliat          |  20.267 |     71.546 | 1 (0.000) → 2 (5.017) → 3 (13.267)   |
| Pistolet (pistol)                        | infernex        |  20.767 |     72.231 | 1 (0.000) → 2 (5.017) → 3 (13.517)   |
| Pistolet (pistol)                        | kane            |  26.017 |     65.343 | 1 (0.000) → 2 (8.267) → 3 (17.017)   |
| Pistolet (pistol)                        | lind            |  40.517 |     64.171 | 1 (0.000) → 2 (16.767) → 3 (29.767)  |
| Pistolet (pistol)                        | orbisDirector   |   8.767 |     82.129 | 1 (0.000) → 2 (1.767) → 3 (5.767)    |
| Pistolet (pistol)                        | orbisStrikeLead |   7.767 |     88.197 | 1 (0.000)                            |
| Pistolet (pistol)                        | paragon         |  16.767 |     65.606 | 1 (0.000) → 2 (4.267) → 3 (10.767)   |
| Pistolet (pistol)                        | scrapMech       |  17.017 |     76.396 | 1 (0.000) → 2 (4.517) → 3 (11.017)   |
| Pistolet (pistol)                        | securityChief   |  13.267 |     67.839 | 1 (0.000) → 2 (2.267) → 3 (7.767)    |
| Pistolet (pistol)                        | twin            |  23.267 |     68.768 | 1 (0.000) → 2 (5.267) → 3 (14.267)   |
| Pistolet (pistol)                        | twin_echo       |   2.767 |    137.349 | 1 (0.000)                            |
| QBZ-195 (qbz195)                         | goliat          |  15.783 |     91.869 | 1 (0.000) → 2 (3.783) → 3 (9.917)    |
| QBZ-195 (qbz195)                         | infernex        |  15.850 |     94.637 | 1 (0.000) → 2 (3.850) → 3 (10.050)   |
| QBZ-195 (qbz195)                         | kane            |  20.383 |     83.401 | 1 (0.000) → 2 (6.817) → 3 (13.350)   |
| QBZ-195 (qbz195)                         | lind            |  28.750 |     90.435 | 1 (0.000) → 2 (9.917) → 3 (20.650)   |
| QBZ-195 (qbz195)                         | orbisDirector   |   7.550 |     95.364 | 1 (0.000) → 2 (1.150) → 3 (4.717)    |
| QBZ-195 (qbz195)                         | orbisStrikeLead |   4.650 |    147.312 | 1 (0.000)                            |
| QBZ-195 (qbz195)                         | paragon         |  12.283 |     89.552 | 1 (0.000) → 2 (1.817) → 3 (7.017)    |
| QBZ-195 (qbz195)                         | scrapMech       |  12.550 |    103.586 | 1 (0.000) → 2 (2.150) → 3 (7.150)    |
| QBZ-195 (qbz195)                         | securityChief   |  10.383 |     86.677 | 1 (0.000) → 2 (1.483) → 3 (6.683)    |
| QBZ-195 (qbz195)                         | twin            |  15.983 |    100.104 | 1 (0.000) → 2 (4.050) → 3 (10.450)   |
| QBZ-195 (qbz195)                         | twin_echo       |   1.817 |    209.174 | 1 (0.000)                            |
| Rewolwer (revolver)                      | goliat          |  10.050 |    144.279 | 1 (0.000) → 2 (2.683) → 3 (5.883)    |
| Rewolwer (revolver)                      | infernex        |  10.583 |    141.732 | 1 (0.000) → 2 (2.683) → 3 (6.417)    |
| Rewolwer (revolver)                      | kane            |  12.617 |    134.742 | 1 (0.000) → 2 (3.217) → 3 (7.917)    |
| Rewolwer (revolver)                      | lind            |  22.550 |    115.299 | 1 (0.000) → 2 (8.983) → 3 (16.783)   |
| Rewolwer (revolver)                      | orbisDirector   |   5.350 |    134.579 | 1 (0.000) → 2 (1.083) → 3 (3.217)    |
| Rewolwer (revolver)                      | orbisStrikeLead |   3.217 |    212.953 | 1 (0.000)                            |
| Rewolwer (revolver)                      | paragon         |   7.917 |    138.947 | 1 (0.000) → 2 (1.617) → 3 (4.283)    |
| Rewolwer (revolver)                      | scrapMech       |   8.983 |    144.712 | 1 (0.000) → 2 (2.150) → 3 (5.350)    |
| Rewolwer (revolver)                      | securityChief   |   6.417 |    140.260 | 1 (0.000) → 2 (1.617) → 3 (4.283)    |
| Rewolwer (revolver)                      | twin            |  12.083 |    132.414 | 1 (0.000) → 2 (2.683) → 3 (6.417)    |
| Rewolwer (revolver)                      | twin_echo       |   1.617 |    235.052 | 1 (0.000)                            |
| M417N (rifle)                            | goliat          |  14.817 |     97.863 | 1 (0.000) → 2 (2.917) → 3 (8.617)    |
| M417N (rifle)                            | infernex        |  17.817 |     84.191 | 1 (0.000) → 2 (4.417) → 3 (11.117)   |
| M417N (rifle)                            | kane            |  18.417 |     92.308 | 1 (0.000) → 2 (6.017) → 3 (12.217)   |
| M417N (rifle)                            | lind            |  30.817 |     84.370 | 1 (0.000) → 2 (11.217) → 3 (23.117)  |
| M417N (rifle)                            | orbisDirector   |   8.717 |     82.600 | 1 (0.000) → 2 (1.417) → 3 (5.217)    |
| M417N (rifle)                            | orbisStrikeLead |   5.417 |    126.462 | 1 (0.000)                            |
| M417N (rifle)                            | paragon         |  13.717 |     80.194 | 1 (0.000) → 2 (2.217) → 3 (8.017)    |
| M417N (rifle)                            | scrapMech       |  14.317 |     90.803 | 1 (0.000) → 2 (2.517) → 3 (8.217)    |
| M417N (rifle)                            | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.817) → 3 (6.017)    |
| M417N (rifle)                            | twin            |  18.217 |     87.832 | 1 (0.000) → 2 (4.617) → 3 (11.517)   |
| M417N (rifle)                            | twin_echo       |   2.217 |    171.429 | 1 (0.000)                            |
| SCAR-X (scarX)                           | goliat          |  13.883 |    104.442 | 1 (0.000) → 2 (2.550) → 3 (7.950)    |
| SCAR-X (scarX)                           | infernex        |  16.717 |     89.731 | 1 (0.000) → 2 (4.050) → 3 (10.383)   |
| SCAR-X (scarX)                           | kane            |  20.217 |     84.089 | 1 (0.000) → 2 (7.017) → 3 (13.750)   |
| SCAR-X (scarX)                           | lind            |  29.117 |     89.296 | 1 (0.000) → 2 (10.517) → 3 (21.850)  |
| SCAR-X (scarX)                           | orbisDirector   |   8.083 |     89.072 | 1 (0.000) → 2 (1.350) → 3 (5.117)    |
| SCAR-X (scarX)                           | orbisStrikeLead |   4.983 |    137.458 | 1 (0.000)                            |
| SCAR-X (scarX)                           | paragon         |  12.950 |     84.942 | 1 (0.000) → 2 (2.017) → 3 (7.417)    |
| SCAR-X (scarX)                           | scrapMech       |  13.350 |     97.378 | 1 (0.000) → 2 (2.283) → 3 (7.550)    |
| SCAR-X (scarX)                           | securityChief   |  10.783 |     83.462 | 1 (0.000) → 2 (1.617) → 3 (7.017)    |
| SCAR-X (scarX)                           | twin            |  19.017 |     84.137 | 1 (0.000) → 2 (4.183) → 3 (10.783)   |
| SCAR-X (scarX)                           | twin_echo       |   2.017 |    188.430 | 1 (0.000)                            |
| Rozpraszacz (scatter)                    | goliat          |  15.183 |     95.499 | 1 (0.000) → 2 (4.017) → 3 (9.517)    |
| Rozpraszacz (scatter)                    | infernex        |  17.183 |     87.294 | 1 (0.000) → 2 (4.017) → 3 (11.017)   |
| Rozpraszacz (scatter)                    | kane            |  20.683 |     82.192 | 1 (0.000) → 2 (6.850) → 3 (13.683)   |
| Rozpraszacz (scatter)                    | lind            |  29.683 |     87.591 | 1 (0.000) → 2 (11.683) → 3 (22.017)  |
| Rozpraszacz (scatter)                    | orbisDirector   |   8.183 |     87.984 | 1 (0.000) → 2 (2.017) → 3 (5.350)    |
| Rozpraszacz (scatter)                    | orbisStrikeLead |   5.350 |    128.037 | 1 (0.000)                            |
| Rozpraszacz (scatter)                    | paragon         |  12.350 |     89.069 | 1 (0.000) → 2 (2.683) → 3 (7.517)    |
| Rozpraszacz (scatter)                    | scrapMech       |  13.683 |     95.006 | 1 (0.000) → 2 (3.350) → 3 (8.850)    |
| Rozpraszacz (scatter)                    | securityChief   |   8.850 |    101.695 | 1 (0.000) → 2 (2.017) → 3 (5.350)    |
| Rozpraszacz (scatter)                    | twin            |  17.183 |     93.113 | 1 (0.000) → 2 (4.017) → 3 (11.017)   |
| Rozpraszacz (scatter)                    | twin_echo       |   2.683 |    141.615 | 1 (0.000)                            |
| Pistolet maszynowy (smg)                 | goliat          |  35.483 |     40.864 | 1 (0.000) → 2 (9.817) → 3 (22.483)   |
| Pistolet maszynowy (smg)                 | infernex        |  37.783 |     39.700 | 1 (0.000) → 2 (11.383) → 3 (24.783)  |
| Pistolet maszynowy (smg)                 | kane            |  44.150 |     38.505 | 1 (0.000) → 2 (14.217) → 3 (29.317)  |
| Pistolet maszynowy (smg)                 | lind            |  74.417 |     34.938 | 1 (0.000) → 2 (31.017) → 3 (57.483)  |
| Pistolet maszynowy (smg)                 | orbisDirector   |  18.150 |     39.669 | 1 (0.000) → 2 (4.950) → 3 (11.983)   |
| Pistolet maszynowy (smg)                 | orbisStrikeLead |  15.717 |     43.584 | 1 (0.000)                            |
| Pistolet maszynowy (smg)                 | paragon         |  27.083 |     40.615 | 1 (0.000) → 2 (7.517) → 3 (18.150)   |
| Pistolet maszynowy (smg)                 | scrapMech       |  31.083 |     41.823 | 1 (0.000) → 2 (9.550) → 3 (20.183)   |
| Pistolet maszynowy (smg)                 | securityChief   |  22.217 |     40.510 | 1 (0.000) → 2 (5.483) → 3 (13.950)   |
| Pistolet maszynowy (smg)                 | twin            |  46.183 |     34.645 | 1 (0.000) → 2 (13.617) → 3 (29.050)  |
| Pistolet maszynowy (smg)                 | twin_echo       |   7.450 |     51.007 | 1 (0.000)                            |
| Snajperka (sniper)                       | goliat          |  10.017 |    144.759 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | infernex        |  10.017 |    149.750 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | kane            |  13.767 |    123.487 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | lind            |  18.767 |    138.544 | 1 (0.000) → 2 (7.517) → 3 (13.767)   |
| Snajperka (sniper)                       | orbisDirector   |   6.267 |    114.894 | 1 (0.000) → 2 (1.267) → 3 (3.767)    |
| Snajperka (sniper)                       | orbisStrikeLead |   3.767 |    181.858 | 1 (0.000)                            |
| Snajperka (sniper)                       | paragon         |   8.767 |    125.475 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | scrapMech       |  10.017 |    129.784 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | securityChief   |   6.267 |    143.617 | 1 (0.000) → 2 (1.267) → 3 (3.767)    |
| Snajperka (sniper)                       | twin            |  10.017 |    159.734 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | twin_echo       |   2.517 |    150.993 | 1 (0.000)                            |
| SVD-30 (svd30)                           | goliat          |  13.950 |    103.943 | 1 (0.000) → 2 (2.567) → 3 (8.117)    |
| SVD-30 (svd30)                           | infernex        |  13.950 |    107.527 | 1 (0.000) → 2 (2.850) → 3 (8.117)    |
| SVD-30 (svd30)                           | kane            |  17.433 |     97.514 | 1 (0.000) → 2 (5.483) → 3 (11.600)   |
| SVD-30 (svd30)                           | lind            |  28.250 |     92.035 | 1 (0.000) → 2 (10.467) → 3 (20.350)  |
| SVD-30 (svd30)                           | orbisDirector   |   8.400 |     85.714 | 1 (0.000) → 2 (1.433) → 3 (5.200)    |
| SVD-30 (svd30)                           | orbisStrikeLead |   4.917 |    139.322 | 1 (0.000)                            |
| SVD-30 (svd30)                           | paragon         |  11.600 |     94.828 | 1 (0.000) → 2 (2.000) → 3 (7.550)    |
| SVD-30 (svd30)                           | scrapMech       |  13.383 |     97.136 | 1 (0.000) → 2 (2.283) → 3 (7.833)    |
| SVD-30 (svd30)                           | securityChief   |   8.683 |    103.647 | 1 (0.000) → 2 (1.717) → 3 (5.767)    |
| SVD-30 (svd30)                           | twin            |  16.017 |     99.896 | 1 (0.000) → 2 (2.850) → 3 (8.400)    |
| SVD-30 (svd30)                           | twin_echo       |   2.000 |    190.000 | 1 (0.000)                            |
| Błyskawica (chain)                       | goliat          |  34.983 |     41.448 | 1 (0.000) → 2 (2.517) → 3 (18.183)   |
| Błyskawica (chain)                       | infernex        |  34.983 |     42.878 | 1 (0.000) → 2 (2.517) → 3 (18.183)   |
| Błyskawica (chain)                       | kane            |  42.183 |     40.300 | 1 (0.000) → 2 (3.767) → 3 (22.983)   |
| Błyskawica (chain)                       | lind            |  66.183 |     39.285 | 1 (0.000) → 2 (10.983) → 3 (42.183)  |
| Błyskawica (chain)                       | orbisDirector   |   9.150 |     78.689 | 1 (0.000) → 2 (1.267) → 3 (3.767)    |
| Błyskawica (chain)                       | orbisStrikeLead |   3.767 |    181.858 | 1 (0.000)                            |
| Błyskawica (chain)                       | paragon         |  25.383 |     43.336 | 1 (0.000) → 2 (2.100) → 3 (13.383)   |
| Błyskawica (chain)                       | scrapMech       |  27.783 |     46.791 | 1 (0.000) → 2 (2.517) → 3 (15.783)   |
| Błyskawica (chain)                       | securityChief   |  15.783 |     57.022 | 1 (0.000) → 2 (1.683) → 3 (6.183)    |
| Błyskawica (chain)                       | twin            |  39.783 |     40.218 | 1 (0.000) → 2 (2.933) → 3 (20.583)   |
| Błyskawica (chain)                       | twin_echo       |   2.100 |    180.952 | 1 (0.000)                            |
| Pchnięcie Rezonansu (push)               | goliat          |  84.633 |     17.133 | 1 (0.000) → 2 (17.433) → 3 (51.033)  |
| Pchnięcie Rezonansu (push)               | infernex        |  89.433 |     16.772 | 1 (0.000) → 2 (17.433) → 3 (53.433)  |
| Pchnięcie Rezonansu (push)               | kane            | 113.433 |     14.987 | 1 (0.000) → 2 (27.033) → 3 (70.233)  |
| Pchnięcie Rezonansu (push)               | lind            |       ∞ |     14.389 | 1 (0.000) → 2 (53.433) → 3 (127.833) |
| Pchnięcie Rezonansu (push)               | orbisDirector   |  32.033 |     22.477 | 1 (0.000) → 2 (4.217) → 3 (22.233)   |
| Pchnięcie Rezonansu (push)               | orbisStrikeLead |  30.833 |     22.216 | 1 (0.000)                            |
| Pchnięcie Rezonansu (push)               | paragon         |  55.433 |     19.844 | 1 (0.000) → 2 (7.833) → 3 (31.433)   |
| Pchnięcie Rezonansu (push)               | scrapMech       |  65.433 |     19.868 | 1 (0.000) → 2 (12.633) → 3 (39.033)  |
| Pchnięcie Rezonansu (push)               | securityChief   |  60.633 |     14.843 | 1 (0.000) → 2 (4.817) → 3 (27.033)   |
| Pchnięcie Rezonansu (push)               | twin            |  99.033 |     16.156 | 1 (0.000) → 2 (22.233) → 3 (60.633)  |
| Pchnięcie Rezonansu (push)               | twin_echo       |   7.833 |     48.511 | 1 (0.000)                            |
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
| Ostrze: combo lekkie (plasmaBlade:combo) | goliat          |  12.917 |    112.258 | 1 (0.000) → 2 (3.583) → 3 (8.250)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | infernex        |  12.917 |    116.129 | 1 (0.000) → 2 (3.750) → 3 (8.250)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | kane            |  15.083 |    112.707 | 1 (0.000) → 2 (5.083) → 3 (10.083)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | lind            |  20.417 |    127.347 | 1 (0.000) → 2 (6.750) → 3 (14.417)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | orbisDirector   |   6.917 |    104.096 | 1 (0.000) → 2 (1.750) → 3 (4.417)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | orbisStrikeLead |   5.083 |    134.754 | 1 (0.000)                            |
| Ostrze: combo lekkie (plasmaBlade:combo) | paragon         |   9.750 |    112.821 | 1 (0.000) → 2 (2.750) → 3 (6.417)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | scrapMech       |  10.917 |    119.084 | 1 (0.000) → 2 (3.083) → 3 (7.083)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | securityChief   |   8.417 |    106.931 | 1 (0.000) → 2 (2.250) → 3 (5.583)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | twin            |  14.417 |    110.983 | 1 (0.000) → 2 (4.750) → 3 (9.583)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | twin_echo       |   2.750 |    138.182 | 1 (0.000)                            |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | goliat          |  17.000 |     85.294 | 1 (0.000) → 2 (5.333) → 3 (11.167)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | infernex        |  17.000 |     88.235 | 1 (0.000) → 2 (5.333) → 3 (11.167)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | kane            |  21.667 |     78.462 | 1 (0.000) → 2 (7.667) → 3 (14.667)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | lind            |  28.667 |     90.698 | 1 (0.000) → 2 (10.000) → 3 (20.500)  |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | orbisDirector   |  10.000 |     72.000 | 1 (0.000) → 2 (3.000) → 3 (6.500)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | orbisStrikeLead |   7.667 |     89.348 | 1 (0.000)                            |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | paragon         |  13.500 |     81.481 | 1 (0.000) → 2 (4.167) → 3 (8.833)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | scrapMech       |  14.667 |     88.636 | 1 (0.000) → 2 (4.167) → 3 (9.417)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | securityChief   |  11.167 |     80.597 | 1 (0.000) → 2 (3.000) → 3 (7.083)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | twin            |  21.083 |     75.889 | 1 (0.000) → 2 (6.500) → 3 (14.083)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | twin_echo       |   4.167 |     91.200 | 1 (0.000)                            |

### Przy ścianie

| Wróg            | Ostrze TTK (s) | Moc TTK (s) | Strzelec TTK (s) | Mediana (s) | Ostrze / mediana | Moc / mediana | Strzelec / mediana | W przedziale |
| --------------- | -------------: | ----------: | ---------------: | ----------: | ---------------: | ------------: | -----------------: | ------------ |
| goliat          |         12.917 |      41.433 |           14.817 |      14.817 |            0.872 |         2.796 |              1.000 | NIE          |
| infernex        |         12.917 |      41.450 |           17.183 |      17.183 |            0.752 |         2.412 |              1.000 | NIE          |
| kane            |         15.083 |      51.050 |           18.417 |      18.417 |            0.819 |         2.772 |              1.000 | NIE          |
| lind            |         20.417 |      79.850 |           29.683 |      29.683 |            0.688 |         2.690 |              1.000 | NIE          |
| orbisDirector   |          6.917 |      15.033 |            8.183 |       8.183 |            0.845 |         1.837 |              1.000 | TAK          |
| orbisStrikeLead |          5.083 |       9.233 |            5.350 |       5.350 |            0.950 |         1.726 |              1.000 | TAK          |
| paragon         |          9.750 |      27.033 |           12.350 |      12.350 |            0.789 |         2.189 |              1.000 | NIE          |
| scrapMech       |         10.917 |      31.833 |           13.683 |      13.683 |            0.798 |         2.326 |              1.000 | NIE          |
| securityChief   |          8.417 |      22.233 |            8.850 |       8.850 |            0.951 |         2.512 |              1.000 | NIE          |
| twin            |         14.417 |      53.433 |           17.183 |      17.183 |            0.839 |         3.110 |              1.000 | NIE          |
| twin_echo       |          2.750 |       3.033 |            2.217 |       2.750 |            1.000 |         1.103 |              0.806 | TAK          |

| Wróg            | Wybrane ostrze    | Priorytet mocy (oba sloty) | Wybrana broń |
| --------------- | ----------------- | -------------------------- | ------------ |
| goliat          | plasmaBlade:combo | chain → push               | rifle        |
| infernex        | plasmaBlade:combo | chain → push               | scatter      |
| kane            | plasmaBlade:combo | chain → push               | rifle        |
| lind            | plasmaBlade:combo | chain → push               | scatter      |
| orbisDirector   | plasmaBlade:combo | chain → push               | scatter      |
| orbisStrikeLead | plasmaBlade:combo | chain → push               | scatter      |
| paragon         | plasmaBlade:combo | chain → push               | scatter      |
| scrapMech       | plasmaBlade:combo | chain → push               | scatter      |
| securityChief   | plasmaBlade:combo | chain → push               | scatter      |
| twin            | plasmaBlade:combo | chain → push               | scatter      |
| twin_echo       | plasmaBlade:combo | chain → push               | rifle        |

| Narzędzie                                | Boss            | TTK (s) | DPS (HP/s) | Wejścia w fazy (s)                   |
| ---------------------------------------- | --------------- | ------: | ---------: | ------------------------------------ |
| ACR-X (acrX)                             | goliat          |  13.267 |    109.296 | 1 (0.000) → 2 (2.817) → 3 (8.517)    |
| ACR-X (acrX)                             | infernex        |  13.567 |    110.565 | 1 (0.000) → 2 (2.917) → 3 (8.717)    |
| ACR-X (acrX)                             | kane            |  15.517 |    109.560 | 1 (0.000) → 2 (5.067) → 3 (10.217)   |
| ACR-X (acrX)                             | lind            |  25.267 |    102.902 | 1 (0.000) → 2 (9.317) → 3 (18.467)   |
| ACR-X (acrX)                             | orbisDirector   |   6.067 |    118.681 | 1 (0.000) → 2 (1.417) → 3 (3.817)    |
| ACR-X (acrX)                             | orbisStrikeLead |   4.967 |    137.919 | 1 (0.000)                            |
| ACR-X (acrX)                             | paragon         |  10.017 |    109.817 | 1 (0.000) → 2 (2.217) → 3 (6.367)    |
| ACR-X (acrX)                             | scrapMech       |  10.317 |    126.010 | 1 (0.000) → 2 (2.517) → 3 (6.867)    |
| ACR-X (acrX)                             | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.817) → 3 (5.567)    |
| ACR-X (acrX)                             | twin            |  14.917 |    107.263 | 1 (0.000) → 2 (3.117) → 3 (8.917)    |
| ACR-X (acrX)                             | twin_echo       |   2.217 |    171.429 | 1 (0.000)                            |
| AK-94 (ak94)                             | goliat          |  14.417 |    100.578 | 1 (0.000) → 2 (2.517) → 3 (8.417)    |
| AK-94 (ak94)                             | infernex        |  14.517 |    103.330 | 1 (0.000) → 2 (2.617) → 3 (8.517)    |
| AK-94 (ak94)                             | kane            |  17.817 |     95.416 | 1 (0.000) → 2 (5.617) → 3 (11.817)   |
| AK-94 (ak94)                             | lind            |  26.917 |     96.594 | 1 (0.000) → 2 (10.517) → 3 (20.417)  |
| AK-94 (ak94)                             | orbisDirector   |   8.517 |     84.540 | 1 (0.000) → 2 (1.317) → 3 (5.017)    |
| AK-94 (ak94)                             | orbisStrikeLead |   5.017 |    136.545 | 1 (0.000)                            |
| AK-94 (ak94)                             | paragon         |  11.917 |     92.308 | 1 (0.000) → 2 (2.017) → 3 (7.817)    |
| AK-94 (ak94)                             | scrapMech       |  13.817 |     94.089 | 1 (0.000) → 2 (2.317) → 3 (8.017)    |
| AK-94 (ak94)                             | securityChief   |   8.917 |    100.935 | 1 (0.000) → 2 (1.617) → 3 (5.617)    |
| AK-94 (ak94)                             | twin            |  15.017 |    106.548 | 1 (0.000) → 2 (2.817) → 3 (8.617)    |
| AK-94 (ak94)                             | twin_echo       |   1.917 |    198.261 | 1 (0.000)                            |
| AR-19 (ar19)                             | goliat          |  15.183 |     95.499 | 1 (0.000) → 2 (2.683) → 3 (8.767)    |
| AR-19 (ar19)                             | infernex        |  15.350 |     97.720 | 1 (0.000) → 2 (2.767) → 3 (8.850)    |
| AR-19 (ar19)                             | kane            |  19.267 |     88.235 | 1 (0.000) → 2 (5.517) → 3 (12.433)   |
| AR-19 (ar19)                             | lind            |  26.100 |     99.617 | 1 (0.000) → 2 (9.433) → 3 (19.267)   |
| AR-19 (ar19)                             | orbisDirector   |   8.683 |     82.917 | 1 (0.000) → 2 (1.350) → 3 (5.100)    |
| AR-19 (ar19)                             | orbisStrikeLead |   5.183 |    132.154 | 1 (0.000)                            |
| AR-19 (ar19)                             | paragon         |   9.850 |    111.675 | 1 (0.000) → 2 (2.100) → 3 (6.600)    |
| AR-19 (ar19)                             | scrapMech       |  12.933 |    100.515 | 1 (0.000) → 2 (2.433) → 3 (8.433)    |
| AR-19 (ar19)                             | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (1.683) → 3 (5.767)    |
| AR-19 (ar19)                             | twin            |  15.767 |    101.480 | 1 (0.000) → 2 (3.017) → 3 (9.100)    |
| AR-19 (ar19)                             | twin_echo       |   2.100 |    180.952 | 1 (0.000)                            |
| Łukomiot (arcCaster)                     | goliat          |  49.767 |     29.136 | 1 (0.000) → 2 (14.767) → 3 (32.267)  |
| Łukomiot (arcCaster)                     | infernex        |  51.517 |     29.117 | 1 (0.000) → 2 (16.267) → 3 (34.017)  |
| Łukomiot (arcCaster)                     | kane            |  60.017 |     28.325 | 1 (0.000) → 2 (18.267) → 3 (39.017)  |
| Łukomiot (arcCaster)                     | lind            | 147.767 |     17.595 | 1 (0.000) → 2 (72.267) → 3 (119.517) |
| Łukomiot (arcCaster)                     | orbisDirector   |  26.767 |     26.899 | 1 (0.000) → 2 (7.517) → 3 (18.017)   |
| Łukomiot (arcCaster)                     | orbisStrikeLead |  21.767 |     31.470 | 1 (0.000)                            |
| Łukomiot (arcCaster)                     | paragon         |  37.517 |     29.320 | 1 (0.000) → 2 (11.267) → 3 (25.267)  |
| Łukomiot (arcCaster)                     | scrapMech       |  44.267 |     29.367 | 1 (0.000) → 2 (14.767) → 3 (30.267)  |
| Łukomiot (arcCaster)                     | securityChief   |  58.267 |     15.446 | 1 (0.000) → 2 (9.267) → 3 (21.517)   |
| Łukomiot (arcCaster)                     | twin            |  55.017 |     29.082 | 1 (0.000) → 2 (16.517) → 3 (35.767)  |
| Łukomiot (arcCaster)                     | twin_echo       |  11.267 |     33.728 | 1 (0.000)                            |
| AUG-A9 (augA9)                           | goliat          |  15.183 |     95.499 | 1 (0.000) → 2 (2.683) → 3 (8.767)    |
| AUG-A9 (augA9)                           | infernex        |  15.350 |     97.720 | 1 (0.000) → 2 (2.767) → 3 (8.850)    |
| AUG-A9 (augA9)                           | kane            |  19.267 |     88.235 | 1 (0.000) → 2 (5.517) → 3 (12.433)   |
| AUG-A9 (augA9)                           | lind            |  26.100 |     99.617 | 1 (0.000) → 2 (9.433) → 3 (19.267)   |
| AUG-A9 (augA9)                           | orbisDirector   |   8.683 |     82.917 | 1 (0.000) → 2 (1.350) → 3 (5.100)    |
| AUG-A9 (augA9)                           | orbisStrikeLead |   5.183 |    132.154 | 1 (0.000)                            |
| AUG-A9 (augA9)                           | paragon         |   9.850 |    111.675 | 1 (0.000) → 2 (2.100) → 3 (6.600)    |
| AUG-A9 (augA9)                           | scrapMech       |  12.933 |    100.515 | 1 (0.000) → 2 (2.433) → 3 (8.433)    |
| AUG-A9 (augA9)                           | securityChief   |   9.517 |     94.571 | 1 (0.000) → 2 (1.683) → 3 (5.767)    |
| AUG-A9 (augA9)                           | twin            |  15.767 |    101.480 | 1 (0.000) → 2 (3.017) → 3 (9.100)    |
| AUG-A9 (augA9)                           | twin_echo       |   2.100 |    180.952 | 1 (0.000)                            |
| Laser ciągły (beam)                      | goliat          | 104.383 |     13.891 | 1 (0.000) → 2 (34.083) → 3 (69.633)  |
| Laser ciągły (beam)                      | infernex        | 111.533 |     13.449 | 1 (0.000) → 2 (36.033) → 3 (73.933)  |
| Laser ciągły (beam)                      | kane            |       ∞ |     12.958 | 1 (0.000) → 2 (43.183) → 3 (85.783)  |
| Laser ciągły (beam)                      | lind            |       ∞ |      8.456 | 1 (0.000) → 2 (120.833)              |
| Laser ciągły (beam)                      | orbisDirector   |  50.633 |     14.220 | 1 (0.000) → 2 (15.583) → 3 (34.283)  |
| Laser ciągły (beam)                      | orbisStrikeLead |  48.183 |     14.217 | 1 (0.000)                            |
| Laser ciągły (beam)                      | paragon         |  83.233 |     13.216 | 1 (0.000) → 2 (26.733) → 3 (57.183)  |
| Laser ciągły (beam)                      | scrapMech       |  87.833 |     14.801 | 1 (0.000) → 2 (31.633) → 3 (59.833)  |
| Laser ciągły (beam)                      | securityChief   |  95.183 |      9.455 | 1 (0.000) → 2 (20.283) → 3 (43.683)  |
| Laser ciągły (beam)                      | twin            |       ∞ |     12.900 | 1 (0.000) → 2 (38.783) → 3 (78.633)  |
| Laser ciągły (beam)                      | twin_echo       |  24.983 |     15.210 | 1 (0.000)                            |
| Blaster (blaster)                        | goliat          |  31.350 |     46.252 | 1 (0.000) → 2 (9.350) → 3 (20.517)   |
| Blaster (blaster)                        | infernex        |  31.517 |     47.594 | 1 (0.000) → 2 (9.517) → 3 (20.683)   |
| Blaster (blaster)                        | kane            |  42.183 |     40.300 | 1 (0.000) → 2 (13.517) → 3 (28.683)  |
| Blaster (blaster)                        | lind            |  63.350 |     41.042 | 1 (0.000) → 2 (27.183) → 3 (48.183)  |
| Blaster (blaster)                        | orbisDirector   |  15.683 |     45.909 | 1 (0.000) → 2 (3.350) → 3 (9.517)    |
| Blaster (blaster)                        | orbisStrikeLead |  13.683 |     50.061 | 1 (0.000)                            |
| Blaster (blaster)                        | paragon         |  24.517 |     44.867 | 1 (0.000) → 2 (7.183) → 3 (16.350)   |
| Blaster (blaster)                        | scrapMech       |  25.017 |     51.965 | 1 (0.000) → 2 (7.683) → 3 (16.350)   |
| Blaster (blaster)                        | securityChief   |  20.517 |     43.867 | 1 (0.000) → 2 (5.183) → 3 (13.517)   |
| Blaster (blaster)                        | twin            |  35.350 |     45.262 | 1 (0.000) → 2 (9.850) → 3 (22.350)   |
| Blaster (blaster)                        | twin_echo       |   7.017 |     54.157 | 1 (0.000)                            |
| Granatnik kasetowy (clusterLauncher)     | goliat          |  24.167 |     60.000 | 1 (0.000) → 2 (7.517) → 3 (15.533)   |
| Granatnik kasetowy (clusterLauncher)     | infernex        |  25.017 |     59.960 | 1 (0.000) → 2 (7.517) → 3 (16.267)   |
| Granatnik kasetowy (clusterLauncher)     | kane            |  30.017 |     56.635 | 1 (0.000) → 2 (10.017) → 3 (19.333)  |
| Granatnik kasetowy (clusterLauncher)     | lind            |  51.267 |     50.715 | 1 (0.000) → 2 (23.767) → 3 (38.767)  |
| Granatnik kasetowy (clusterLauncher)     | orbisDirector   |  12.933 |     55.670 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Granatnik kasetowy (clusterLauncher)     | orbisStrikeLead |  10.017 |     68.386 | 1 (0.000)                            |
| Granatnik kasetowy (clusterLauncher)     | paragon         |  18.100 |     60.773 | 1 (0.000) → 2 (5.583) → 3 (12.517)   |
| Granatnik kasetowy (clusterLauncher)     | scrapMech       |  20.017 |     64.946 | 1 (0.000) → 2 (6.267) → 3 (13.767)   |
| Granatnik kasetowy (clusterLauncher)     | securityChief   |  23.767 |     37.868 | 1 (0.000) → 2 (5.017) → 3 (10.567)   |
| Granatnik kasetowy (clusterLauncher)     | twin            |  28.000 |     57.143 | 1 (0.000) → 2 (8.767) → 3 (18.767)   |
| Granatnik kasetowy (clusterLauncher)     | twin_echo       |   5.583 |     68.060 | 1 (0.000)                            |
| Kusza magnetyczna (crossbow)             | goliat          |   5.600 |    258.929 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | infernex        |   5.600 |    267.857 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | kane            |   5.600 |    303.571 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | lind            |  11.183 |    232.489 | 1 (0.000) → 2 (3.367) → 3 (7.833)    |
| Kusza magnetyczna (crossbow)             | orbisDirector   |   2.250 |    320.000 | 1 (0.000) → 2 (0.017) → 3 (1.133)    |
| Kusza magnetyczna (crossbow)             | orbisStrikeLead |   2.250 |    304.444 | 1 (0.000)                            |
| Kusza magnetyczna (crossbow)             | paragon         |   5.600 |    196.429 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | scrapMech       |   5.600 |    232.143 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | securityChief   |   4.483 |    200.743 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | twin            |   5.600 |    285.714 | 1 (0.000) → 2 (1.133) → 3 (3.367)    |
| Kusza magnetyczna (crossbow)             | twin_echo       |   1.133 |    335.294 | 1 (0.000)                            |
| Granat EMP (emp)                         | goliat          |       ∞ |      8.304 | 1 (0.000) → 2 (57.767) → 3 (116.267) |
| Granat EMP (emp)                         | infernex        |       ∞ |      8.375 | 1 (0.000) → 2 (59.267) → 3 (119.267) |
| Granat EMP (emp)                         | kane            |       ∞ |      8.358 | 1 (0.000) → 2 (68.267)               |
| Granat EMP (emp)                         | lind            |       ∞ |      7.722 | 1 (0.000) → 2 (117.767)              |
| Granat EMP (emp)                         | orbisDirector   |  87.767 |      8.204 | 1 (0.000) → 2 (29.267) → 3 (60.767)  |
| Granat EMP (emp)                         | orbisStrikeLead |  80.267 |      8.534 | 1 (0.000)                            |
| Granat EMP (emp)                         | paragon         |       ∞ |      8.375 | 1 (0.000) → 2 (44.267) → 3 (90.767)  |
| Granat EMP (emp)                         | scrapMech       |       ∞ |      8.365 | 1 (0.000) → 2 (57.767) → 3 (108.767) |
| Granat EMP (emp)                         | securityChief   |       ∞ |      6.333 | 1 (0.000) → 2 (36.767) → 3 (75.767)  |
| Granat EMP (emp)                         | twin            |       ∞ |      8.367 | 1 (0.000) → 2 (63.767)               |
| Granat EMP (emp)                         | twin_echo       |  44.267 |      8.584 | 1 (0.000)                            |
| FAMAS-F3 (famasF3)                       | goliat          |  10.783 |    134.467 | 1 (0.000) → 2 (1.617) → 3 (6.817)    |
| FAMAS-F3 (famasF3)                       | infernex        |  12.350 |    121.457 | 1 (0.000) → 2 (1.683) → 3 (6.883)    |
| FAMAS-F3 (famasF3)                       | kane            |  15.383 |    110.509 | 1 (0.000) → 2 (3.917) → 3 (9.650)    |
| FAMAS-F3 (famasF3)                       | lind            |  21.383 |    121.590 | 1 (0.000) → 2 (7.283) → 3 (15.383)   |
| FAMAS-F3 (famasF3)                       | orbisDirector   |   7.150 |    100.699 | 1 (0.000) → 2 (0.817) → 3 (4.050)    |
| FAMAS-F3 (famasF3)                       | orbisStrikeLead |   2.283 |    300.000 | 1 (0.000)                            |
| FAMAS-F3 (famasF3)                       | paragon         |   7.750 |    141.935 | 1 (0.000) → 2 (1.283) → 3 (4.983)    |
| FAMAS-F3 (famasF3)                       | scrapMech       |   7.950 |    163.522 | 1 (0.000) → 2 (1.617) → 3 (5.183)    |
| FAMAS-F3 (famasF3)                       | securityChief   |   7.550 |    119.205 | 1 (0.000) → 2 (1.017) → 3 (4.450)    |
| FAMAS-F3 (famasF3)                       | twin            |  13.083 |    122.293 | 1 (0.000) → 2 (1.817) → 3 (7.017)    |
| FAMAS-F3 (famasF3)                       | twin_echo       |   1.217 |    312.329 | 1 (0.000)                            |
| M260 (m260)                              | goliat          |  12.433 |    116.622 | 1 (0.000) → 2 (2.933) → 3 (6.767)    |
| M260 (m260)                              | infernex        |  12.517 |    119.840 | 1 (0.000) → 2 (3.017) → 3 (6.933)    |
| M260 (m260)                              | kane            |  17.350 |     97.983 | 1 (0.000) → 2 (4.017) → 3 (10.683)   |
| M260 (m260)                              | lind            |  26.100 |     99.617 | 1 (0.000) → 2 (10.683) → 3 (19.350)  |
| M260 (m260)                              | orbisDirector   |   6.100 |    118.033 | 1 (0.000) → 2 (1.433) → 3 (3.850)    |
| M260 (m260)                              | orbisStrikeLead |   4.017 |    170.539 | 1 (0.000)                            |
| M260 (m260)                              | paragon         |  10.767 |    102.167 | 1 (0.000) → 2 (2.267) → 3 (5.517)    |
| M260 (m260)                              | scrapMech       |  11.517 |    112.880 | 1 (0.000) → 2 (2.517) → 3 (5.933)    |
| M260 (m260)                              | securityChief   |   9.600 |     93.750 | 1 (0.000) → 2 (1.850) → 3 (4.683)    |
| M260 (m260)                              | twin            |  14.100 |    113.475 | 1 (0.000) → 2 (3.183) → 3 (9.600)    |
| M260 (m260)                              | twin_echo       |   2.267 |    167.647 | 1 (0.000)                            |
| Pistolet (pistol)                        | goliat          |  20.267 |     71.546 | 1 (0.000) → 2 (5.017) → 3 (13.267)   |
| Pistolet (pistol)                        | infernex        |  20.767 |     72.231 | 1 (0.000) → 2 (5.017) → 3 (13.517)   |
| Pistolet (pistol)                        | kane            |  26.017 |     65.343 | 1 (0.000) → 2 (8.267) → 3 (17.017)   |
| Pistolet (pistol)                        | lind            |  40.517 |     64.171 | 1 (0.000) → 2 (16.767) → 3 (29.767)  |
| Pistolet (pistol)                        | orbisDirector   |   8.767 |     82.129 | 1 (0.000) → 2 (1.767) → 3 (5.767)    |
| Pistolet (pistol)                        | orbisStrikeLead |   7.767 |     88.197 | 1 (0.000)                            |
| Pistolet (pistol)                        | paragon         |  16.767 |     65.606 | 1 (0.000) → 2 (4.267) → 3 (10.767)   |
| Pistolet (pistol)                        | scrapMech       |  17.017 |     76.396 | 1 (0.000) → 2 (4.517) → 3 (11.017)   |
| Pistolet (pistol)                        | securityChief   |  13.267 |     67.839 | 1 (0.000) → 2 (2.267) → 3 (7.767)    |
| Pistolet (pistol)                        | twin            |  23.267 |     68.768 | 1 (0.000) → 2 (5.267) → 3 (14.267)   |
| Pistolet (pistol)                        | twin_echo       |   2.767 |    137.349 | 1 (0.000)                            |
| QBZ-195 (qbz195)                         | goliat          |  15.783 |     91.869 | 1 (0.000) → 2 (3.783) → 3 (9.917)    |
| QBZ-195 (qbz195)                         | infernex        |  15.850 |     94.637 | 1 (0.000) → 2 (3.850) → 3 (10.050)   |
| QBZ-195 (qbz195)                         | kane            |  20.383 |     83.401 | 1 (0.000) → 2 (6.817) → 3 (13.350)   |
| QBZ-195 (qbz195)                         | lind            |  28.750 |     90.435 | 1 (0.000) → 2 (9.917) → 3 (20.650)   |
| QBZ-195 (qbz195)                         | orbisDirector   |   7.550 |     95.364 | 1 (0.000) → 2 (1.150) → 3 (4.717)    |
| QBZ-195 (qbz195)                         | orbisStrikeLead |   4.650 |    147.312 | 1 (0.000)                            |
| QBZ-195 (qbz195)                         | paragon         |  12.283 |     89.552 | 1 (0.000) → 2 (1.817) → 3 (7.017)    |
| QBZ-195 (qbz195)                         | scrapMech       |  12.550 |    103.586 | 1 (0.000) → 2 (2.150) → 3 (7.150)    |
| QBZ-195 (qbz195)                         | securityChief   |  10.383 |     86.677 | 1 (0.000) → 2 (1.483) → 3 (6.683)    |
| QBZ-195 (qbz195)                         | twin            |  15.983 |    100.104 | 1 (0.000) → 2 (4.050) → 3 (10.450)   |
| QBZ-195 (qbz195)                         | twin_echo       |   1.817 |    209.174 | 1 (0.000)                            |
| Rewolwer (revolver)                      | goliat          |  10.050 |    144.279 | 1 (0.000) → 2 (2.683) → 3 (5.883)    |
| Rewolwer (revolver)                      | infernex        |  10.583 |    141.732 | 1 (0.000) → 2 (2.683) → 3 (6.417)    |
| Rewolwer (revolver)                      | kane            |  12.617 |    134.742 | 1 (0.000) → 2 (3.217) → 3 (7.917)    |
| Rewolwer (revolver)                      | lind            |  22.550 |    115.299 | 1 (0.000) → 2 (8.983) → 3 (16.783)   |
| Rewolwer (revolver)                      | orbisDirector   |   5.350 |    134.579 | 1 (0.000) → 2 (1.083) → 3 (3.217)    |
| Rewolwer (revolver)                      | orbisStrikeLead |   3.217 |    212.953 | 1 (0.000)                            |
| Rewolwer (revolver)                      | paragon         |   7.917 |    138.947 | 1 (0.000) → 2 (1.617) → 3 (4.283)    |
| Rewolwer (revolver)                      | scrapMech       |   8.983 |    144.712 | 1 (0.000) → 2 (2.150) → 3 (5.350)    |
| Rewolwer (revolver)                      | securityChief   |   6.417 |    140.260 | 1 (0.000) → 2 (1.617) → 3 (4.283)    |
| Rewolwer (revolver)                      | twin            |  12.083 |    132.414 | 1 (0.000) → 2 (2.683) → 3 (6.417)    |
| Rewolwer (revolver)                      | twin_echo       |   1.617 |    235.052 | 1 (0.000)                            |
| M417N (rifle)                            | goliat          |  14.817 |     97.863 | 1 (0.000) → 2 (2.917) → 3 (8.617)    |
| M417N (rifle)                            | infernex        |  17.817 |     84.191 | 1 (0.000) → 2 (4.417) → 3 (11.117)   |
| M417N (rifle)                            | kane            |  18.417 |     92.308 | 1 (0.000) → 2 (6.017) → 3 (12.217)   |
| M417N (rifle)                            | lind            |  30.817 |     84.370 | 1 (0.000) → 2 (11.217) → 3 (23.117)  |
| M417N (rifle)                            | orbisDirector   |   8.717 |     82.600 | 1 (0.000) → 2 (1.417) → 3 (5.217)    |
| M417N (rifle)                            | orbisStrikeLead |   5.417 |    126.462 | 1 (0.000)                            |
| M417N (rifle)                            | paragon         |  13.717 |     80.194 | 1 (0.000) → 2 (2.217) → 3 (8.017)    |
| M417N (rifle)                            | scrapMech       |  14.317 |     90.803 | 1 (0.000) → 2 (2.517) → 3 (8.217)    |
| M417N (rifle)                            | securityChief   |   9.017 |     99.815 | 1 (0.000) → 2 (1.817) → 3 (6.017)    |
| M417N (rifle)                            | twin            |  18.217 |     87.832 | 1 (0.000) → 2 (4.617) → 3 (11.517)   |
| M417N (rifle)                            | twin_echo       |   2.217 |    171.429 | 1 (0.000)                            |
| SCAR-X (scarX)                           | goliat          |  13.883 |    104.442 | 1 (0.000) → 2 (2.550) → 3 (7.950)    |
| SCAR-X (scarX)                           | infernex        |  16.717 |     89.731 | 1 (0.000) → 2 (4.050) → 3 (10.383)   |
| SCAR-X (scarX)                           | kane            |  20.217 |     84.089 | 1 (0.000) → 2 (7.017) → 3 (13.750)   |
| SCAR-X (scarX)                           | lind            |  29.117 |     89.296 | 1 (0.000) → 2 (10.517) → 3 (21.850)  |
| SCAR-X (scarX)                           | orbisDirector   |   8.083 |     89.072 | 1 (0.000) → 2 (1.350) → 3 (5.117)    |
| SCAR-X (scarX)                           | orbisStrikeLead |   4.983 |    137.458 | 1 (0.000)                            |
| SCAR-X (scarX)                           | paragon         |  12.950 |     84.942 | 1 (0.000) → 2 (2.017) → 3 (7.417)    |
| SCAR-X (scarX)                           | scrapMech       |  13.350 |     97.378 | 1 (0.000) → 2 (2.283) → 3 (7.550)    |
| SCAR-X (scarX)                           | securityChief   |  10.783 |     83.462 | 1 (0.000) → 2 (1.617) → 3 (7.017)    |
| SCAR-X (scarX)                           | twin            |  19.017 |     84.137 | 1 (0.000) → 2 (4.183) → 3 (10.783)   |
| SCAR-X (scarX)                           | twin_echo       |   2.017 |    188.430 | 1 (0.000)                            |
| Rozpraszacz (scatter)                    | goliat          |  15.183 |     95.499 | 1 (0.000) → 2 (4.017) → 3 (9.517)    |
| Rozpraszacz (scatter)                    | infernex        |  17.183 |     87.294 | 1 (0.000) → 2 (4.017) → 3 (11.017)   |
| Rozpraszacz (scatter)                    | kane            |  20.683 |     82.192 | 1 (0.000) → 2 (6.850) → 3 (13.683)   |
| Rozpraszacz (scatter)                    | lind            |  29.683 |     87.591 | 1 (0.000) → 2 (11.683) → 3 (22.017)  |
| Rozpraszacz (scatter)                    | orbisDirector   |   8.183 |     87.984 | 1 (0.000) → 2 (2.017) → 3 (5.350)    |
| Rozpraszacz (scatter)                    | orbisStrikeLead |   5.350 |    128.037 | 1 (0.000)                            |
| Rozpraszacz (scatter)                    | paragon         |  12.350 |     89.069 | 1 (0.000) → 2 (2.683) → 3 (7.517)    |
| Rozpraszacz (scatter)                    | scrapMech       |  13.683 |     95.006 | 1 (0.000) → 2 (3.350) → 3 (8.850)    |
| Rozpraszacz (scatter)                    | securityChief   |   8.850 |    101.695 | 1 (0.000) → 2 (2.017) → 3 (5.350)    |
| Rozpraszacz (scatter)                    | twin            |  17.183 |     93.113 | 1 (0.000) → 2 (4.017) → 3 (11.017)   |
| Rozpraszacz (scatter)                    | twin_echo       |   2.683 |    141.615 | 1 (0.000)                            |
| Pistolet maszynowy (smg)                 | goliat          |  35.483 |     40.864 | 1 (0.000) → 2 (9.817) → 3 (22.483)   |
| Pistolet maszynowy (smg)                 | infernex        |  37.783 |     39.700 | 1 (0.000) → 2 (11.383) → 3 (24.783)  |
| Pistolet maszynowy (smg)                 | kane            |  44.150 |     38.505 | 1 (0.000) → 2 (14.217) → 3 (29.317)  |
| Pistolet maszynowy (smg)                 | lind            |  74.417 |     34.938 | 1 (0.000) → 2 (31.017) → 3 (57.483)  |
| Pistolet maszynowy (smg)                 | orbisDirector   |  18.150 |     39.669 | 1 (0.000) → 2 (4.950) → 3 (11.983)   |
| Pistolet maszynowy (smg)                 | orbisStrikeLead |  15.717 |     43.584 | 1 (0.000)                            |
| Pistolet maszynowy (smg)                 | paragon         |  27.083 |     40.615 | 1 (0.000) → 2 (7.517) → 3 (18.150)   |
| Pistolet maszynowy (smg)                 | scrapMech       |  31.083 |     41.823 | 1 (0.000) → 2 (9.550) → 3 (20.183)   |
| Pistolet maszynowy (smg)                 | securityChief   |  22.217 |     40.510 | 1 (0.000) → 2 (5.483) → 3 (13.950)   |
| Pistolet maszynowy (smg)                 | twin            |  46.183 |     34.645 | 1 (0.000) → 2 (13.617) → 3 (29.050)  |
| Pistolet maszynowy (smg)                 | twin_echo       |   7.450 |     51.007 | 1 (0.000)                            |
| Snajperka (sniper)                       | goliat          |  10.017 |    144.759 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | infernex        |  10.017 |    149.750 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | kane            |  13.767 |    123.487 | 1 (0.000) → 2 (3.767) → 3 (8.767)    |
| Snajperka (sniper)                       | lind            |  18.767 |    138.544 | 1 (0.000) → 2 (7.517) → 3 (13.767)   |
| Snajperka (sniper)                       | orbisDirector   |   6.267 |    114.894 | 1 (0.000) → 2 (1.267) → 3 (3.767)    |
| Snajperka (sniper)                       | orbisStrikeLead |   3.767 |    181.858 | 1 (0.000)                            |
| Snajperka (sniper)                       | paragon         |   8.767 |    125.475 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | scrapMech       |  10.017 |    129.784 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | securityChief   |   6.267 |    143.617 | 1 (0.000) → 2 (1.267) → 3 (3.767)    |
| Snajperka (sniper)                       | twin            |  10.017 |    159.734 | 1 (0.000) → 2 (2.517) → 3 (6.267)    |
| Snajperka (sniper)                       | twin_echo       |   2.517 |    150.993 | 1 (0.000)                            |
| SVD-30 (svd30)                           | goliat          |  13.950 |    103.943 | 1 (0.000) → 2 (2.567) → 3 (8.117)    |
| SVD-30 (svd30)                           | infernex        |  13.950 |    107.527 | 1 (0.000) → 2 (2.850) → 3 (8.117)    |
| SVD-30 (svd30)                           | kane            |  17.433 |     97.514 | 1 (0.000) → 2 (5.483) → 3 (11.600)   |
| SVD-30 (svd30)                           | lind            |  28.250 |     92.035 | 1 (0.000) → 2 (10.467) → 3 (20.350)  |
| SVD-30 (svd30)                           | orbisDirector   |   8.400 |     85.714 | 1 (0.000) → 2 (1.433) → 3 (5.200)    |
| SVD-30 (svd30)                           | orbisStrikeLead |   4.917 |    139.322 | 1 (0.000)                            |
| SVD-30 (svd30)                           | paragon         |  11.600 |     94.828 | 1 (0.000) → 2 (2.000) → 3 (7.550)    |
| SVD-30 (svd30)                           | scrapMech       |  13.383 |     97.136 | 1 (0.000) → 2 (2.283) → 3 (7.833)    |
| SVD-30 (svd30)                           | securityChief   |   8.683 |    103.647 | 1 (0.000) → 2 (1.717) → 3 (5.767)    |
| SVD-30 (svd30)                           | twin            |  16.017 |     99.896 | 1 (0.000) → 2 (2.850) → 3 (8.400)    |
| SVD-30 (svd30)                           | twin_echo       |   2.000 |    190.000 | 1 (0.000)                            |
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
| Pchnięcie Rezonansu (push)               | goliat          |  41.433 |     34.996 | 1 (0.000) → 2 (4.233) → 3 (22.233)   |
| Pchnięcie Rezonansu (push)               | infernex        |  41.450 |     36.188 | 1 (0.000) → 2 (4.233) → 3 (22.250)   |
| Pchnięcie Rezonansu (push)               | kane            |  51.050 |     33.301 | 1 (0.000) → 2 (7.850) → 3 (29.450)   |
| Pchnięcie Rezonansu (push)               | lind            |  79.850 |     32.561 | 1 (0.000) → 2 (15.033) → 3 (51.033)  |
| Pchnięcie Rezonansu (push)               | orbisDirector   |  15.033 |     47.894 | 1 (0.000) → 2 (1.833) → 3 (7.000)    |
| Pchnięcie Rezonansu (push)               | orbisStrikeLead |   9.233 |     74.188 | 1 (0.000)                            |
| Pchnięcie Rezonansu (push)               | paragon         |  27.033 |     40.691 | 1 (0.000) → 2 (3.033) → 3 (12.650)   |
| Pchnięcie Rezonansu (push)               | scrapMech       |  31.833 |     40.838 | 1 (0.000) → 2 (3.617) → 3 (17.433)   |
| Pchnięcie Rezonansu (push)               | securityChief   |  22.233 |     40.480 | 1 (0.000) → 2 (2.433) → 3 (7.850)    |
| Pchnięcie Rezonansu (push)               | twin            |  53.433 |     29.944 | 1 (0.000) → 2 (5.417) → 3 (31.833)   |
| Pchnięcie Rezonansu (push)               | twin_echo       |   3.033 |    125.275 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | goliat          |       ∞ |      8.596 | 1 (0.000) → 2 (54.767) → 3 (112.367) |
| Fala uderzeniowa (shockwave)             | infernex        |       ∞ |      8.625 | 1 (0.000) → 2 (54.767) → 3 (115.967) |
| Fala uderzeniowa (shockwave)             | kane            |       ∞ |      8.067 | 1 (0.000) → 2 (69.150)               |
| Fala uderzeniowa (shockwave)             | lind            |       ∞ |      8.389 | 1 (0.000) → 2 (105.150)              |
| Fala uderzeniowa (shockwave)             | orbisDirector   |  87.150 |      8.262 | 1 (0.000) → 2 (25.967) → 3 (58.367)  |
| Fala uderzeniowa (shockwave)             | orbisStrikeLead |  76.367 |      8.970 | 1 (0.000)                            |
| Fala uderzeniowa (shockwave)             | paragon         |       ∞ |      8.667 | 1 (0.000) → 2 (40.367) → 3 (87.167)  |
| Fala uderzeniowa (shockwave)             | scrapMech       |       ∞ |      9.333 | 1 (0.000) → 2 (51.150) → 3 (97.950)  |
| Fala uderzeniowa (shockwave)             | securityChief   |       ∞ |      6.500 | 1 (0.000) → 2 (33.167) → 3 (72.767)  |
| Fala uderzeniowa (shockwave)             | twin            |       ∞ |      8.033 | 1 (0.000) → 2 (65.550)               |
| Fala uderzeniowa (shockwave)             | twin_echo       |  40.367 |      9.414 | 1 (0.000)                            |
| Ostrze: combo lekkie (plasmaBlade:combo) | goliat          |  12.917 |    112.258 | 1 (0.000) → 2 (3.583) → 3 (8.250)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | infernex        |  12.917 |    116.129 | 1 (0.000) → 2 (3.750) → 3 (8.250)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | kane            |  15.083 |    112.707 | 1 (0.000) → 2 (5.083) → 3 (10.083)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | lind            |  20.417 |    127.347 | 1 (0.000) → 2 (6.750) → 3 (14.417)   |
| Ostrze: combo lekkie (plasmaBlade:combo) | orbisDirector   |   6.917 |    104.096 | 1 (0.000) → 2 (1.750) → 3 (4.417)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | orbisStrikeLead |   5.083 |    134.754 | 1 (0.000)                            |
| Ostrze: combo lekkie (plasmaBlade:combo) | paragon         |   9.750 |    112.821 | 1 (0.000) → 2 (2.750) → 3 (6.417)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | scrapMech       |  10.917 |    119.084 | 1 (0.000) → 2 (3.083) → 3 (7.083)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | securityChief   |   8.417 |    106.931 | 1 (0.000) → 2 (2.250) → 3 (5.583)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | twin            |  14.417 |    110.983 | 1 (0.000) → 2 (4.750) → 3 (9.583)    |
| Ostrze: combo lekkie (plasmaBlade:combo) | twin_echo       |   2.750 |    138.182 | 1 (0.000)                            |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | goliat          |  17.000 |     85.294 | 1 (0.000) → 2 (5.333) → 3 (11.167)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | infernex        |  17.000 |     88.235 | 1 (0.000) → 2 (5.333) → 3 (11.167)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | kane            |  21.667 |     78.462 | 1 (0.000) → 2 (7.667) → 3 (14.667)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | lind            |  28.667 |     90.698 | 1 (0.000) → 2 (10.000) → 3 (20.500)  |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | orbisDirector   |  10.000 |     72.000 | 1 (0.000) → 2 (3.000) → 3 (6.500)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | orbisStrikeLead |   7.667 |     89.348 | 1 (0.000)                            |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | paragon         |  13.500 |     81.481 | 1 (0.000) → 2 (4.167) → 3 (8.833)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | scrapMech       |  14.667 |     88.636 | 1 (0.000) → 2 (4.167) → 3 (9.417)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | securityChief   |  11.167 |     80.597 | 1 (0.000) → 2 (3.000) → 3 (7.083)    |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | twin            |  21.083 |     75.889 | 1 (0.000) → 2 (6.500) → 3 (14.083)   |
| Ostrze: ciężki atak (plasmaBlade:heavy)  | twin_echo       |   4.167 |     91.200 | 1 (0.000)                            |

## Wnioski

- Bramka (paczka ×5, otwarta przestrzeń): 0/53 wrogów poza przedziałem (brak). Pojedyncze TTK (informacyjnie): 52/53. Przy ścianie (informacyjnie, paczka): 8/53.
- Pojedyncze TTK jest bardzo wrażliwe na obrażenia jednego trafienia (zabójstwo w 1/60 s wobec 0,4 s ostrza); dlatego bramkę liczy paczka.
- Wynik jest liczbową podstawą decyzji o danych. Nie zastępuje playtestu 12 fal ani oceny feel.

## Meta-progres (F4)

Symulacja 5 typowych runów nowego gracza na Poziomie zagrożenia 0 (`src/balance/metaSim.ts`, `tests/unit/metaBalance.test.ts`). **Wynik: poziom 7, 5 zakupów w warsztacie** (cel bramki F4: poziom 5–8, 2–5 zakupów, pierwszy run co najmniej 1 poziom, żaden run więcej niż 3 poziomy).

Model runu: stała ścieżka przez sektor Kurogane Arms (warstwy: walka, walka, walka, elita, sklep, elita, odpoczynek, boss). `roomsCleared` to wszystkie ukończone węzły (tak liczy `RunManager`: także sklep i odpoczynek, a przy zwycięstwie boss), więc śmierć w warstwie L daje L − 1 pokoi, a zwycięstwo 8. `elitesCleared`: 0, 1, 1, 2. Zabójstwa: 6 na pokój walki, 10 na elitę, boss 1 + 4 pomocników. `elapsedS`: suma `expectedDurationS` ukończonych pokoi. Po każdym runie gracz kupuje zachłannie talenty (najtańszy dostępny węzeł, remis: id) za wszystkie wolne punkty oraz odblokowania (najtańsze dostępne), dopóki go stać.

| Run                    | Pokoje | Elity | Zabójstwa | Czas (s) |  XP | NOX | Poziom po runie | Talenty kupione | Zakupy w warsztacie     | NOX po zakupach |
| ---------------------- | -----: | ----: | --------: | -------: | --: | --: | --------------: | --------------: | ----------------------- | --------------: |
| 1. Śmierć w warstwie 3 |      2 |     0 |        12 |      300 |  50 |  22 |               2 |               1 | —                       |              22 |
| 2. Śmierć w warstwie 5 |      4 |     1 |        28 |      660 | 140 |  58 |               3 |               1 | weapon:rifle            |              48 |
| 3. Zwycięstwo          |      8 |     2 |        43 |     1275 | 330 | 163 |               5 |               2 | weapon:ar19, power:grab |              67 |
| 4. Śmierć w warstwie 6 |      5 |     1 |        28 |      720 | 165 |  63 |               6 |               1 | weapon:ak94             |              34 |
| 5. Zwycięstwo          |      8 |     2 |        43 |     1275 | 330 | 163 |               7 |               1 | power:shockwave         |              97 |

Nagrody za typowe zwycięstwo i śmierć w warstwie 5 na Poziomach zagrożenia 0–3 (zwycięstwo dolicza `victoryData` poza `rewardMult`):

| Poziom zagrożenia | `rewardMult` | Zwycięstwo: XP | NOX | Śmierć w warstwie 5: XP | NOX |
| ----------------: | -----------: | -------------: | --: | ----------------------: | --: |
|                 0 |            1 |            330 | 163 |                     140 |  58 |
|                 1 |         1.15 |            379 | 197 |                     161 |  67 |
|                 2 |          1.3 |            429 | 222 |                     182 |  75 |
|                 3 |         1.45 |            479 | 246 |                     203 |  84 |

## Dzielnice runów (R5d)

Typowa trasa ma osiem warstw. Czas to suma projektowych czasów pokoi. Presja to średnia suma kosztów wrogów z faktycznego planera fal dla 100 seedów r5d-0…99, na bazowym poziomie zagrożenia. Wspólny boss jest pominięty w presji.

| Dzielnica                | Czas modelowy (s) | Presja | Kredyty / zagrożenie |
| ------------------------ | ----------------: | -----: | -------------------: |
| Kurogane Arms            |              1275 |  47.48 |                    5 |
| Bulwar · Helixa Dynamics |              1275 |  56.12 |                    6 |

Wzrost presji na Bulwarze wynosi 18.2%.

## Dzielnice runów (R5d)

Typowa trasa ma osiem warstw. Czas to suma projektowych czasów pokoi. Presja to średnia suma kosztów wrogów z faktycznego planera fal dla 100 seedów r5d-0…99, na bazowym poziomie zagrożenia. Wspólny boss jest pominięty w presji.

| Dzielnica                | Czas modelowy (s) | Presja | Kredyty / zagrożenie |
| ------------------------ | ----------------: | -----: | -------------------: |
| Kurogane Arms            |              1275 |  47.48 |                    5 |
| Bulwar · Helixa Dynamics |              1275 |  56.12 |                    6 |

Wzrost presji na Bulwarze wynosi 18.2%.

## Dzielnice runów (R5d)

Typowa trasa ma osiem warstw. Czas to suma projektowych czasów pokoi. Presja to średnia suma kosztów wrogów z faktycznego planera fal dla 100 seedów r5d-0…99, na bazowym poziomie zagrożenia. Wspólny boss jest pominięty w presji.

| Dzielnica                | Czas modelowy (s) | Presja | Kredyty / zagrożenie |
| ------------------------ | ----------------: | -----: | -------------------: |
| Kurogane Arms            |              1275 |  47.48 |                    5 |
| Bulwar · Helixa Dynamics |              1275 |  56.12 |                    6 |

Wzrost presji na Bulwarze wynosi 18.2%.

## Rdzenie GEN II

| Rdzeń                 | Scenariusz                                                                      |    Bez rdzenia |     Z rdzeniem |
| --------------------- | ------------------------------------------------------------------------------- | -------------: | -------------: |
| Fala cięcia           | Dodatkowy DPS na cel poza zasięgiem ostrza, przy jednym trafieniu fali co 1.2 s |         0 HP/s |    40.000 HP/s |
| Lustro naprowadzające | Wróg strzela w blok gracza                                                      | nie modelowane | nie modelowane |
| Echo                  | Błyskawica, TTK paczki 5 × helixGuard w otwartej przestrzeni                    |        3.767 s |        2.933 s |
| Pętla zwrotna         | Błyskawica, TTK paczki 5 × helixGuard w otwartej przestrzeni                    |        3.767 s |        2.167 s |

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
| Domknięcie       | 3 × executor kolejno, kombo ostrza              |       4.917 |     4.917 |       0.0% | 134.237 | 134.237 |       0.0% |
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
