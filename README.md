# NEORYDER

Roguelite z widokiem z pierwszej osoby w cyberpunkowym mieście Neo-Ryd. Grasz agentem komórki ruchu oporu „Iskra” przeciwko Koalicji korporacji: ostrze plazmowe, blastery i moce Rezonansu w ręku, nocne neonowe uliczki, czerwoni wrogowie. Każdy run kończy się trwałym postępem postaci.

Gra działa w przeglądarce (TypeScript, Three.js, Rapier).

## Co jest w grze

- **Samouczek** (`?scene=tutorial`): 11 ćwiczeń ruchu i walki, zakończonych przejściem do kryjówki.
- **Kampania fabularna:** 20 misji (od „Masztów” do „Ciszy”) z dialogami przez radio, celami dodatkowymi i punktami kontrolnymi. „Nocny dyżur” ma cichą fazę: patrole i kamery wykrywają gracza, a alarm zmienia przebieg misji. W „Nadajniku” bronisz trzech węzłów na dachach Bulwaru. W „Śluzie” otwierasz trzy grodzie przed końcem płukania komór. W „Kamertonie” odłączasz kapsuły w trzech skrzydłach i walczysz z dr Agatą Lind. W „Palaczu” obstawiasz dwa punkty i przejmujesz rozkaz dowódcy Orbis przed wyczyszczeniem tabletu. W „Kamiennej” bronisz kryjówki i osłaniasz ewakuację przed zalaniem torów. W „Sali monitorów” przeprowadzasz Bajta przez piętro ochrony Orbis, żeby zgrać plany Masztu i uciec szybem. W „Przerwie w dostawie” wybierasz kolejność trzech podstacji i wracasz przez zaciemniony węzeł do szybu. W „Strojeniu” przebijasz się przez targ na Bulwarze, rozbijasz przekaźnik Chóru i wyprowadzasz Tymona do windy. W „Pionie” jedziesz trzema otwartymi windami Masztu w burzy, bronisz konsoli napędu, a gdy Orbis zrywa hamulec, Ida trzyma platformę Rezonansem aż do progu Korony. W finale, „Ciszy”, przebijasz się do węzła Chóru na szczycie Masztu: w drugiej fazie Chór zagłusza Rezonans, więc bronisz transferu dysonansu samym ostrzem i bronią, a na końcu w cichym biurze czeka Wiktor Sarnecki.
- **Trzy ścieżki buildów:** Ostrze, Rezonans (moce) i Strzelec, plus hybrydy z synergiami. Dziesięć broni (m.in. pistolet, rewolwer, karabin, kusza, snajperka, broń wiązkowa i EMP) i moduły broni.
- **Drużyna:** do dwóch towarzyszy (Nadia, Szron) w misjach i runach.
- **Run 15–25 minut:** mapa sektora z wyborem ścieżki, pokoje walki i elit, sklep, odpoczynek, boss. Dzielnicę wybiera się na tablicy misji:
  - **Kurogane Arms**: magazyn i galeria handlowa,
  - **Bulwar · Helixa Dynamics** (po misji „Nocny dyżur”): bezpłatna przychodnia na 61. piętrze, z blokiem operacyjnym i przeszklonym atrium oraz nocny targ pod estakadą z kładkami, herbaciarnią i dokiem maglevu. Trudniejsze walki, wyższa wypłata.
  - Stację maglevu „Bulwar Północny” można zwiedzić w scenie testowej `?scene=room-test&room=run9&debug=1`. Mapa czeka na odbiór przed włączeniem do losowania.
- **Wrogowie** od szturmowców i dronów po ochroniarzy i sanitariuszy Helixy (mgła spowalniająca ze strzykawki).
- **Implanty na czas runu** i **trwały postęp:** poziom postaci, drzewka talentów, odblokowania broni, mocy i modułów.
- **Kryjówka** w nieczynnej stacji metra: terminal drzewek, warsztat, tablica misji z Poziomem zagrożenia i wyborem dzielnicy, poligon.

## Uruchomienie

Wymaga Node.js 22.12 lub nowszego.

```bash
npm install
npm run dev        # http://localhost:5173
```

Z menu wybierz „Kryjówka”, podejdź do tablicy misji i rozpocznij run.

## Sterowanie

| Klawisz / mysz | Akcja                                                    |
| -------------- | -------------------------------------------------------- |
| W / S / A / D  | ruch                                                     |
| Shift          | sprint                                                   |
| Spacja (×2)    | skok i podwójny skok                                     |
| Q              | dash                                                     |
| Ctrl           | kucanie (w sprincie: ślizg)                              |
| LPM            | cios lub strzał; przytrzymanie ostrza = ciężki atak      |
| PPM            | blok; wciśnięty tuż przed trafieniem pocisku = parowanie |
| R              | zamiana ostrze / broń                                    |
| 1 / 2 / 3      | wybór broni                                              |
| F              | moc Rezonansu                                            |
| E              | interakcja w kryjówce                                    |
| Esc            | pauza i ustawienia                                       |

## Komendy

| Komenda                    | Co robi                                                 |
| -------------------------- | ------------------------------------------------------- |
| `npm run dev`              | serwer deweloperski z panelem strojenia                 |
| `npm run check`            | typy, lint i testy jednostkowe                          |
| `npm run e2e`              | testy w przeglądarce (Playwright)                       |
| `npm run build`            | build produkcyjny do `dist/`                            |
| `npm run balance`          | symulacja balansu, raport w `docs/balance.md`           |
| `npm run balance:missions` | raport balansu misji kampanii w `docs/balance-misje.md` |

## Wdrożenie

Produkcja i podgląd każdego PR idą przez Vercel (integracja z GitHubem): Vercel sam wykrywa Vite, buduje `npm run build` i publikuje `dist/`. Repo nie ma innej konfiguracji hostingu.

## Dokumentacja

- `docs/gdd.md` — projekt gry
- `docs/roadmap.md` — wizja i fazy
- `docs/systems/` — specyfikacje systemów
- `docs/api.md` — kontrakty między modułami
