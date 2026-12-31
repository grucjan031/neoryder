# Tryb foto

Gracz zatrzymuje grę, odlatuje kamerą od postaci, ustawia kadr i filtr i zapisuje PNG na dysk. Nic nie jest wysyłane do sieci.

## Wejście i wyjście

Przycisk „Tryb foto” w menu pauzy, pod „Ustawieniami”. Widoczny, gdy scena zwraca `PhotoHost` i nie trwa odtwarzanie powtórki. Sceny z trybem: misja, run (także wyzwanie dnia i Podbój), areny (arena, Freeplay, wyzwanie tygodnia, Bez końca, mutatory), kryjówka, strzelnica, pokoje testowe, `map-walk`. `Esc`, „Wróć” i B wracają do menu pauzy.

Gra stoi przez cały czas: pętla jest w pauzie, scena dostaje `frameDt = 0` (deszcz, iskry i animacje zostają w kadrze), a kliknięcie w obraz, utrata fokusu i `Esc` nie wznawiają gry.

## Sterowanie

| Klawiatura i mysz | Pad | Działanie |
| --- | --- | --- |
| WASD | lewa gałka | ruch w kierunku patrzenia |
| Q / E | LB / RB | dół / góra |
| Shift | | szybciej |
| przeciąganie myszą | prawa gałka | obrót |
| kółko | LT / RT | pole widzenia 20–100° |
| Z / C | | przechył do ±45° |
| R | | kamera wraca do oczu gracza |
| Enter | A | zdjęcie; na przycisku z fokusem działa przycisk |
| H | Y | ukryj albo pokaż panel |
| Esc | B | menu pauzy |
| Tab, strzałki | krzyżak | panel |

Przy ukrytym panelu `H`, `Esc`, `Enter`, `Tab`, strzałki, krzyżak i B tylko przywracają panel. Ruch kamery działa dalej.

## Kamera

Logika w `src/core/photo.ts` (bez Three.js i DOM). Wygładzanie ruchu to dokładna całka, więc droga nie zależy od liczby klatek. Zasięg to kula wokół oczu gracza (`tuning.photo.rangeM`). Ściany i podłogę blokuje `src/physics/photoHost.ts`: `castShape` kuli o promieniu `radiusM` po warstwach `World` i `BulletBlocker`, bez nowych ciał; po zderzeniu kamera zsuwa się wzdłuż osi. Obiekty bez kolidera kamera przenika.

## Obraz

- Filtry i kadry: `src/data/ui/photoFilters.json` (napis `filter`, barwna nakładka, linie kineskopu, dodatkowa winieta).
- Podgląd: `filter` CSS na płótnie gry i płótno nakładki. Plik: ten sam napis w `ctx.filter` i ta sama funkcja nakładki. Gdy przeglądarka nie zna `ctx.filter`, plik powstaje bez filtra, a komunikat to mówi.
- Siatka i czarne pasy są tylko w podglądzie; plik jest przycięty do kadru.
- Plik w pełnej rozdzielczości płótna (automatyczne obniżanie rozdzielczości wyłączone na czas trybu), nazwa `neoryder-<scena>-<RRRRMMDD-GGMMSS>.png`.
- Błysk ramki znika przy wyłączonych błyskach.

## Ukrywanie interfejsu

Klasa `photo-active` na `body` chowa wszystko poza płótnem gry (`.game-canvas`), panelem trybu i konsolą debug. Znaczniki w świecie 3D z listy `WORLD_MARKERS` (`src/ui/photoMode.ts`: paski nad wrogami, znacznik dobicia, znaczniki i paski sojuszników, strefy celów, szyldy stacji i znaczniki rozmówców w kryjówce) są chowane na czas każdej klatki. Ręce z bronią i nogi chowa sama scena, gdy dostaje obcą kamerę.

## Zapis ustawień

`localStorage`, klucz `neoryder:photo`: filtr, suwaki, kadr, siatka, podpis. Walidacja zod; zepsuty wpis daje wartości domyślne.

## Debug

Liczby w `tuning.photo` (lil-gui). Sprawdzenie w 30 sekund: `?scene=range&debug=1`, `Esc`, „Tryb foto”.
