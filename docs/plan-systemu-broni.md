# Plan: system broni B (zlecenie Gracjana, 2026-12-08)

Cel: strzelanie wzorowane na Battlefieldzie (broń laserowa), 10 karabinów, gadżety, dron sojusznik,
nagrody po runie z wyborem 1 z 3 i legendarne bronie składane z fragmentów w Klaserze.

## Decyzje architekta

- **Karabiny (10):** pierwowzór → nazwa w grze. Sklep (6): M417N (dawny `rifle`, id bez zmian), AK-94 (`ak94`),
  AR-19 (`ar19`), SCAR-X (`scarX`), AUG-A9 (`augA9`), FAMAS-F3 (`famasF3`, seria 3). Tylko z nagrody po runie (4):
  SVD-30 (`svd30`, DMR), M260 (`m260`, LSW), QBZ-195 (`qbz195`), ACR-X (`acrX`). Pole `source: shop|drop`.
- **Charakterystyka jak w BF:** obrażenia ze spadkiem z dystansem (`damageFalloff`), tempo, odrzut w symulacji
  (`recoil`, wzór pionowy + poziomy z odchyleniem), rozrzut rosnący w serii (`spreadBloom`), kara w ruchu
  (`moveSpreadScale`), mnożnik głowy per broń (`headshotMultiplier`, domyślnie 2,0), przegrzanie zamiast magazynka
  (`heatPerShot`, `coolingScale`, `overheatLockScale`), czas celowania (`aimInScale`). Celowanie przez celownik daje
  ~25–40× mniejszy rozrzut niż z biodra.
- **Trafienia:** dekoracje map (`decor`, oprawa) dostają collidery blokujące pociski — koniec obrażeń „przez cienkie
  materiały”. Hurtboxy wrogów podążają za pozą (wychylenie, kucanie, przewrócenie), osobne strefy głowa/tułów/kończyny.
- **Głowa premiowana:** wyższy mnożnik, osobny znacznik trafienia i dźwięk, bonus Danych i XP za zabójstwo w głowę.
- **Gadżety (slot 4, klawisz 4):** Paralizator PZ-10 (1 strzał / 10 s, paraliż 3 s; dodatki: krótsze odnowienie,
  łańcuch do 5 celów, dłuższy paraliż) i ER-7 pistolet anty-dronowy (wielki impuls EMP, ogromne obrażenia dronom,
  zero piechocie; dodatki: promień, odnowienie, wyłączanie wieżyczek, impuls kierunkowy).
- **Pistolety:** nowe modele P-19 (pistolet), M93-L (blaster), R-412 (rewolwer).
- **Dron sojusznik:** zakładka „Dron” w warsztacie, zakup drona, trzy ścieżki dodatków: przeciwdronowa, przeciw
  piechocie, medyczna (leczy gracza).
- **Dodatki do broni:** gniazda w modelach (`socket_optic`, `socket_under`, `socket_side`, `muzzle`); optyka
  z realnym powiększeniem (1×, 1×, 2,5×, 4×, 8×) i sensownym wpływem na celność; bez udziwnień.
- **Nagroda po runie — wybór 1 z 3** (zawsze do odebrania): pula = bronie `drop`, których gracz nie ma, i dodatki
  do posiadanych broni; gdy pula pusta lub za mała — karty XP albo Danych.
- **Klaser legendarnych broni (pomysł z 2026-12-08):** bardzo rzadko (≈4% na kartę) w wyborze trafia się karta
  „Fragment legendy”. Wybranie jej otwiera **księgę-klaser** z animacją otwierania okładki. Na stronie jest splash art
  legendarnej broni podzielony na fragmenty (siatka 4×4 = 16). Na starcie widać tylko kontury fragmentów (bez
  spojlera obrazu); zdobyte wcześniej fragmenty są kolorowe, nowy fragment wlatuje i wpasowuje się w swoje miejsce
  z efektem. Komplet = odblokowanie legendarnej broni. Klaser dostępny też z kryjówki (podgląd postępu).
  Na start 3 legendy (decyzja 2026-12-08): **karabin**, **broń biała**, **broń przenośna (gadżet)**. Robocze:
  Halny (legendarny karabin: każdy strzał przebija wszystkich wrogów na linii i cienkie osłony, nigdy się nie
  przegrzewa, zero odrzutu w celowaniu, zabójstwo w głowę wysyła wiązkę w głowy 3 najbliższych wrogów), Cisza (legendarne ostrze: dopóki je trzymasz — dashe bez limitu i bez odnowienia, plus jednocześnie efekty
  wszystkich ostrzy w grze: podstawowego, Miecza Inferno i Miecza elektrycznego), Grawiton (legendarna broń przenośna: ręczny generator osobliwości — rzucona kula wciąga wszystkich wrogów
  w promieniu 12 m na 4 s, zgniata ich i na końcu wybucha; najsłabsza z trzech legend przez ograniczenie: 1 ładunek
  na mapę (wraca na każdej nowej mapie/pokoju runu), w długich misjach dodatkowo odnowienie 90 s; liczby w danych) — nazwy
  i efekty do potwierdzenia przez właścicieli. Splash arty generuje Codex (generator obrazów) wg kierunku architekta,
  w palecie Neon Noir.

## Etapy i wykonawcy

| Etap | Zakres | Wykonawca | Zależy od |
|---|---|---|---|
| Z0 | kontrakt: pola schematu, dane 10 karabinów, ceny | Claude | — |
| Z1 | mechanika strzelania BF (spadek, odrzut, rozrzut, seria, głowa, HUD celownika) | Codex | Z0 |
| Z1b | blokowanie pocisków przez dekoracje, hurtboxy wg pozy | Codex | Z0 |
| Z2 | modele: 10 karabinów, 3 pistolety, paralizator, ER-7 | Codex | Z0 |
| Z3 | nagroda po runie 1 z 3 (pula drop + dodatki, XP/Dane) | Codex | Z0 |
| Z4 | slot 4, paralizator, ER-7 i ich dodatki | Codex | Z1 |
| Z5 | dron sojusznik + zakładka + 3 ścieżki | Codex | Z0 |
| Z6 | dodatki dopasowane do nowych modeli, optyka z powiększeniem | Codex | Z2 |
| Z7 | Klaser: fragmenty legend, księga z animacją, splash arty | Codex (+ wygląd: Claude) | Z3 |
| Odbiór | zrzuty, strojenie, e2e, PR | Claude | wszystko |

## Broń biała (decyzja 2026-12-09)

- Ostrza w grze: **podstawowe** + **Miecz Inferno** (podpala wrogów) + **Miecz elektryczny** (cios przeskakuje
  łańcuchem na pobliskich wrogów, którzy dostają mniejsze obrażenia). Nowe miecze dodaje **Gracjan**.
- Ostrze **plazmowe zostaje jako podstawowe, bez ulepszeń** (bez rdzeni ostrza i łatek talentów na to ostrze);
  podwójne i kosturowe — ukryte i nieużywane (robimy my, zlecenie Z8). Nowe miecze Gracjana ulepsza się normalnie.
- Cisza (Z7) łączy efekty podstawowego, Inferno i elektrycznego — implementacja dopiero po mieczach Gracjana.

## Dalej, poza systemem broni (pomysł 2026-12-09, do uzgodnienia z Gracjanem)

- **Urozmaicenie przeciwników:** pogrupować wrogów w frakcje/rodziny (np. ochrona Helixy, gangi, drony i maszyny,
  elita), w każdej rodzinie dużo więcej wariantów (uzbrojenie, pancerz, zachowanie, wygląd), tak żeby runy były
  różnorodne i żeby nowe bronie (EMP na drony, przebicie na pancerz, głowa na elitę) miały na kim się wykazać.
  Wrogowie i ich AI to obecnie obszar Gracjana — najpierw ustalić podział.
