# Dron sojusznika

Zakładka **Dron** w warsztacie sprzedaje kadłub za 300 Danych od poziomu 3. Zakup obejmuje rdzeń Łowcy. Dron ma 60 HP, prędkość 5 m/s, wysokość lotu 2,4 m i promień orbity 2 m. Zasięg bazowy wynosi 16 m. Wrogowie mogą wybrać go jako cel. Zestrzelony dron wraca po 12 s.

| Slot          | Moduł                     | Efekt                                                     |            Dane | Rdzenie |
| ------------- | ------------------------- | --------------------------------------------------------- | --------------: | ------: |
| Rdzeń         | Łowca dronów              | 4 obrażenia co 0,3 s, ×3 przeciw dronom i hakerom         | w cenie kadłuba |       0 |
| Rdzeń         | Wsparcie ogniowe          | 7 obrażeń co 0,5 s, priorytet piechoty, oznaczenie na 2 s |             180 |       0 |
| Rdzeń         | Medyk                     | 5 HP co 1 s poniżej 70% zdrowia gracza                    |             180 |       0 |
| Broń Łowcy    | Szybki impuls             | 3 obrażenia co 0,18 s                                     |             140 |       0 |
| Broń Łowcy    | Impuls skupiony           | 9 obrażeń co 0,6 s                                        |             200 |       0 |
| Broń wsparcia | Emiter szybkostrzelny     | 4 obrażenia co 0,2 s                                      |             140 |       0 |
| Broń wsparcia | Znacznik laserowy         | 8 obrażeń co 0,7 s, oznaczenie na 4 s                     |             220 |       1 |
| Broń medyka   | Impuls leczniczy          | 9 HP co 1,4 s                                             |             120 |       0 |
| Broń medyka   | Wiązka ciągła             | 2 HP co 0,3 s                                             |             200 |       1 |
| Wyposażenie   | Pancerz kompozytowy       | 84 HP                                                     |             260 |       1 |
| Wyposażenie   | Autonaprawa               | naprawa w 7,2 s                                           |             220 |       0 |
| Wyposażenie   | Czujnik dalekiego zasięgu | zasięg 20 m                                               |             160 |       0 |

Zmiana rdzenia zdejmuje niezgodną broń. Wyposażenie pasuje do wszystkich ról. Trafienie wsparcia nakłada standardowy status `marked` (+20% otrzymywanych obrażeń). Medyk sprawdza widoczność i zasięg. Gra obsługuje podnoszenie członków drużyny przez gracza. Śmierć samego gracza kończy jego walkę.

Zapis meta v8 przechowuje wybór modułów. Migracja z v7 ustawia pusty wybór. Run dostaje kopię konfiguracji w loadoucie.

## Próba w grze

Otwórz `?scene=drone-test&debug=1`. Zmień rdzeń komendą `drone role hunter`, `drone role gunship` albo `drone role medic`. Użyj `hurt 45` do próby leczenia. Komenda `drone kill` rozpoczyna naprawę, a `drone status` pokazuje rolę, HP, pozycję i pozostałe sekundy. W pokoju i na arenie `drone spawn [rola]` przywołuje drona testowego.
