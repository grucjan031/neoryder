# Wydajność: profil i optymalizacja, XII 2026

Cel: więcej klatek bez zmiany wyglądu. Baza pomiaru to commit `79bbbf5e`, stan po to gałąź `wydajnosc` po scaleniu
spelli. Sprzęt: Ryzen 7 7700, RTX 4070, Chromium headless (ANGLE D3D11), 1920 × 1080, jakość wysoka, bez synchronizacji
z monitorem. Narzędzie: `tools/perf/maps.mjs` ([render.md](systems/render.md#pomiar-map)).

## Co ograniczało grę

- **RTX 4070: procesor.** Na najcięższych mapach klatka czekała na polecenia GL, nie na kartę. Potok rysuje scenę kilka
  razy, a każdy przebieg przechodził całe drzewo, szukał programów od nowa i liczył kości.
- **Zintegrowana karta (Radeon, 2 CU): piksele.** Ponad połowę czasu potoku zajmowała kompozycja z tuszem.
- **Zacięcia:** pierwszy wróg kompilował shadery w trakcie gry (250–420 ms), a tekstury szły na kartę po starcie.

## Mapy przed i po

Średnia z kadrów mapy (do 24: sześć miejsc, cztery kierunki) i walka z falą. Zapis `a → b` to przed → po, w nawiasie
rozrzut dwóch przebiegów wykonanych na zmianę.

<!-- TABELA -->

## Co dało zysk

| Zmiana                                                                                        | Pomiar                                                                     |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Jedno przejście drzewa sceny na klatkę (`FrameScene`)                                         | run14 14,7 → 11,3 ms, run23 21,2 → 15,0 ms                                 |
| Osobny materiał maski na rodzaj obiektu, zamrożona statyka, cywil i więzień jako jedna siatka | run14 11,3 → 5,7 ms, run23 15,0 → 5,6 ms, run26 12,5 → 5,9 ms              |
| Plamy lamp i poświaty szyldów jako instancje                                                  | run26 5,9 → 4,2 ms, run30 816 → 709 wywołań; run14 bez zysku               |
| Kafle tuszu w kompozycji                                                                      | zintegrowana karta, run30: kompozycja 55,7 → 36,8 ms, potok 93,3 → 76,8 ms |
| Postacie poza kadrem śpią                                                                     | procesor zwolniony 4×: run14 41 → 34 ms; run12 i run28 w granicach szumu   |
| Rozgrzewka wrogów i tekstur                                                                   | klatka z pierwszym wrogiem 250–420 → ok. 50 ms                             |
| Automatyczna rozdzielczość                                                                    | zintegrowana karta, run30: wysoka 13 → 38 kl./s, średnia 18 → 50 kl./s     |

## Pamięć

Siedem pokoi jednego runu, ten sam seed: tekstury na karcie 551 → 19 MB po wyjściu z pokoju, obiekty tekstur 147 → 34,
bufory 3501 → 1334, programy 416 → 208. Sterta JS jest podobna (235 → 268 MB) i przestaje rosnąć, gdy modele są
w pamięci podręcznej. Powrót do kryjówki przeładowuje stronę, więc tam nic się nie kumuluje.

## Zgodność obrazu

Te same kadry z zatrzymanym czasem, `main` z bazowym potokiem kontra gałąź, różnica > 2/255.

<!-- OBRAZ -->

Różnice, które zostały świadomie:

- **Kryjówka, run30 (odbicia w wodzie, najwyżej kilkanaście stopni na 255):** woda robi zdjęcie otoczenia raz, przy
  pierwszym rysowaniu. Dawniej robiła je przed wczytaniem tekstur, teraz po. Po wyłączeniu czekania na tekstury
  kryjówka zgadza się z bazą co do piksela.
- **boss3:** Goliat i wieżyczka są w innej fazie ruchu spoczynkowego, bo model jest gotowy wcześniej.
- **boss6:** pas przy biurkach to dwie powierzchnie mapy w jednej płaszczyźnie. Pojawia się losowo także w bazie
  (1 na 6 wczytań). To usterka mapy, nie tej zmiany.

Porównanie wykryło po drodze trzy błędy tej pracy, wszystkie naprawione: próbki wrogów na zdjęciu sondy wody (run30),
kolejność kopii materiałów w masce odbić (run5) i test głębi plam lamp (run29).

## Odrzucone

- **Jeden przebieg z wieloma celami (MRT):** kolor i normalne mają inną głębię i inne strony ścian.
- **Skośna płaszczyzna rzutowania w odbiciach, wczesny przebieg głębi, sortowanie od przodu:** brak zysku albo inny obraz
  (`alphaTest`).
- **Wypiekanie kolorów pojedynczych modeli karuzeli:** brak mierzalnego zysku.
- **Pomijanie maski odbić bez mokrej podłogi:** wilgotną podłogę mają prawie wszystkie mapy.
- **Scalanie postaci kryjówki:** mają już własne scalanie i rzadszą animację w oddali.
- **Pomijanie macierzy ukrytych gałęzi w całej scenie:** ok. 0,5 ms zysku przy ryzyku nieruchomych obiektów.
