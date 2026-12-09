# Przegląd przeciwników — co robią, co się pokrywa, czego brakuje

Stan na 2026-12-08 (gałąź `bronie`). Źródła: `src/data/enemies/*.json`, `docs/systems/enemies.md`.
Cel: sprawdzić, czy każdy wróg ma sens i różni się od innych, zanim zaczniemy dokładać warianty (pomysł z planu
`docs/plan-systemu-broni.md`, sekcja o urozmaiceniu przeciwników — do uzgodnienia z Gracjanem).

## Zwykli wrogowie (24)

| Wróg                                     | Archetyp            | HP      | Co robi                                                                                                                 | Jak się z nim walczy                                  | Model                          |
| ---------------------------------------- | ------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------ |
| Szturmowiec (`assaulter`)                | wręcz               | 60      | Biegnie i bije (15), czasem zachodzi z boku                                                                             | strzał, parowanie                                     | `enemy_trooper`                |
| Łowca (`hunter`)                         | wręcz               | 48      | Szybszy Szturmowiec: zawsze z flanki, nie gubi tropu                                                                    | jak wyżej, szybciej                                   | `enemy_hunter`                 |
| Rozstrojony (`rozstrojony`, misje)       | wręcz               | 45      | Szybszy Szturmowiec, krótsze odnowienie ciosu                                                                           | jak wyżej                                             | `enemy_rozstrojony`            |
| Tarczownik (`shielder`)                  | wręcz + tarcza      | 90      | Tarcza z przodu (120°) blokuje kule i ostrze                                                                            | flanka, ciężki cios zbija tarczę na 3 s               | `enemy_shielder`               |
| Egzekutor (`executor`, elita)            | wręcz ciężki        | 220     | Ciężki cios 28, paruje lekkie cięcia i kontruje                                                                         | strzały, ciężkie ciosy, przeczekanie parowania        | `enemy_executor`               |
| Chimera (`chimera`)                      | potwór wręcz        | 220     | Skrada się wolno, nagły sprint 6,9 m/s; bywa zdezorientowana, czasem atakuje innych wrogów                              | czytanie zamachu, wykorzystanie dezorientacji         | `enemy_chimera`                |
| Strzelec (`gunner`)                      | dystans             | 45      | Serie 3×12 z 7–11 m, wychyla się zza osłon                                                                              | osłona, flanka, parowanie pocisku                     | `enemy_gunner`                 |
| Ochroniarz Helixy (`helixGuard`, misje)  | dystans             | 72      | Wolniejszy, twardszy Strzelec; kule ×0,9, ostrze ×1,6                                                                   | dobiec i ciąć                                         | `enemy_helix_guard`            |
| Snajper (`sniper`)                       | daleki dystans      | 35      | Laser 1,6 s, zamrożenie celu, jeden strzał 30 `#heavy` (ostrze nie blokuje)                                             | zejść z linii po zamrożeniu                           | `enemy_sniper`                 |
| Wieżyczka (`turret`)                     | nieruchoma          | 70      | Obrót 45°/s, seria 3×10 z 20 m                                                                                          | flanka                                                | `enemy_turret`                 |
| Dron (`drone`)                           | latający            | 18      | Krąży na 2,6 m, serie 3×6                                                                                               | zestrzelić; EMP i dron sojusznika (nowe)              | `enemy_drone`                  |
| Haker (`hacker`)                         | latający, wsparcie  | 24      | Wiązka zagłusza gracza (`jammed` 3 s)                                                                                   | przerwać celowanie strzałem                           | `enemy_hacker`                 |
| Sanitariusz Helixy (`helixMedic`, misje) | wsparcie            | 32      | Rzuca strzykawki z trującą mgłą (spowolnienie + obrażenia), ucieka z bliska                                             | dopaść go                                             | `enemy_helix_medic`            |
| Ostrzarz (`bladeDancer`)                 | wręcz               | 42      | Szybkie, słabe cięcia (9) po krótkiej zapowiedzi 0,25 s, długi zasięg ostrzy                                            | parowanie, strzał                                     | `enemy_blade_dancer`           |
| Pancernik (`carapace`)                   | wręcz + tarcza      | 120     | Wolny, tarcza 180° blokuje kule i ostrze, cios 14                                                                       | zajść od tyłu, ciężki cios                            | `enemy_carapace`               |
| Ciężki karabin (`heavyGunner`)           | dystans             | 80      | Seria 11 pocisków (5) z 11 m, wolny obrót 120°/s, wolny ruch                                                            | flanka, przerwa po serii                              | `enemy_heavy_gunner`           |
| Strzelba (`shotgunner`)                  | dystans bliski      | 52      | Z 4 m seria 3 pocisków (7) z dużym rozrzutem 14°                                                                        | dystans, osłona                                       | `enemy_shotgunner`             |
| Pistolero (`pistolero`)                  | dystans             | 30      | Szybkie pojedyncze strzały (8), dużo ruchu bokiem                                                                       | przewidzieć tor, strzał                               | `enemy_pistolero`              |
| Truciciel (`poisoner`)                   | wsparcie            | 32      | Jak Sanitariusz: rzuca trującą mgłę, ucieka z bliska                                                                    | dopaść go                                             | `enemy_poisoner`               |
| Pełzacz (`crawler`)                      | wręcz               | 18      | Mały (0,75 m), bardzo szybki (6,2), słaby cios (6)                                                                      | strzał w dół, wręcz                                   | `enemy_crawler`                |
| Kamikadze (`bomber`)                     | wręcz, wybuch       | 40      | Biegnie na gracza; od 2,5 m zapowiedź 0,6 s i wybuch 38 w promieniu 3 m, rani też wrogów                                | zabić z dystansu, doskok w bok                        | `enemy_bomber`                 |
| Skoczek (`leaper`)                       | wręcz, doskok       | 44      | Z 4–8 m kuca 0,45 s i skacze w miejsce, gdzie stałeś; cios 22, potem 0,6 s bezbronny                                    | doskok w bok w chwili wybicia, kara po lądowaniu      | `enemy_leaper`                 |
| Taran (`ram`)                            | wręcz ciężki        | 100     | Z 5–14 m szarża 11 m/s w linii prostej (cios 30 + odrzut); na ścianie ogłuszony 2 s                                     | doskok w bok, ustawić się przed ścianą                | `enemy_ram`                    |
| Dron kamikadze (`bombDrone`)             | latający, wybuch    | 18      | Leci na gracza i wybucha (26, promień 2,8 m) przy 1,1 m albo po 14 s                                                    | zestrzelić w locie                                    | bryła `look: bomb`             |
| Granatnik (`grenadier`)                  | dystans, granat     | 55      | Rzuca granat po łuku (30, promień 3,2 m, zapalnik 1,4 s); za osłoną rzuca częściej                                      | uciec z kręgu, zestrzelić granat                      | `enemy_grenadier`              |
| Moździerzowiec (`mortarman`)             | dystans, moździerz  | 50      | Z ≥ 12 m czerwony znacznik 1,6 s, potem pocisk z góry (45, promień 3,5 m); bez linii widzenia                           | wyjść ze znacznika                                    | `enemy_mortarman`              |
| Rakietnik (`rocketeer`)                  | dystans, rakieta    | 70      | Laser 0,8 s, wolna rakieta (7 m/s, skręt 60°/s, HP 10; 40, promień 3 m)                                                 | zestrzelić rakietę, unik w bok, osłona                | `enemy_rocketeer`              |
| Minerka (`minelayer`)                    | dystans, miny       | 42      | Co 3,2 s stawia minę (maks. 4): uzbraja 0,8 s, wybucha 0,25 s po wejściu w 1,2 m (35)                                   | patrzeć pod nogi, zestrzelić minę                     | `enemy_minelayer`              |
| Osłaniacz (`warden`)                     | wsparcie            | 45      | Tarcza 60 HP na najbliższym wrogu w 10 m (zapowiedź, pęka lub znika z Osłaniaczem), ucieka z bliska                     | zabić Osłaniacza, przebić tarczę                      | `enemy_warden`                 |
| Sygnalista (`signaler`)                  | wsparcie            | 40      | Aura 8 m: wrogowie szybsi ×1,25 i z odnowieniami ×0,85; pierścień na ziemi                                              | zabić pierwszy                                        | `enemy_signaler`               |
| Wzywacz (`caller`)                       | wsparcie            | 40      | Co 12 s (pierwszy po 4 s) przyzywa 2 drony po 1 s zapowiedzi, najwyżej 4 żywe                                           | zabić przed przyzwaniem                               | `enemy_caller`                 |
| Inżynier (`engineer`)                    | wsparcie            | 55      | Stawia wieżyczkę przez 2,5 s (pasek); cios ≥ 20% HP przerywa                                                            | zniszczyć wieżyczkę lub Inżyniera w trakcie           | `enemy_engineer`               |
| Dron-tarcza (`shieldDrone`)              | latający, wsparcie  | 30      | Wisi między sojusznikiem a graczem i łapie pociski; EMP opuszcza panel                                                  | zestrzelić, EMP, flanka                               | `enemy_drone` (look `screen`)  |
| Cień (`shade`)                           | szturmowiec         | 50      | Niewidzialny w ruchu (słychać kroki), odsłania się w zapowiedzi i na 1,5 s po trafieniu                                 | słuchać kroków, trafić w zapowiedź                    | `enemy_shade`                  |
| Mignięcie (`blinker`)                    | szturmowiec         | 42      | Co 6 s znika (zapowiedź 0,5 s) i pojawia się 2,5 m za plecami gracza, potem cios                                        | obrót na sygnał dźwiękowy, unik                       | `enemy_blinker`                |
| Iluzjonista (`illusionist`)              | strzelec            | 55      | Co 14 s 2 kopie-hologramy strzelające bez obrażeń; prawdziwy ma cień pod nogami                                         | znaleźć prawdziwego (cień), kopie giną od 1 trafienia | `enemy_illusionist`            |
| Rój (`swarmNest` + `swarmling`)          | latający, rój       | 6–8 × 6 | 6–8 kul 6 HP krąży wokół gracza, atakują po 2 naraz (4 obrażeń, serie po 1)                                             | EMP (opadają), broń z rozrzutem                       | `enemy_drone` (look `swarm`)   |
| Pająk (`spider`)                         | dystans, skoki      | 55      | Co 3,5 s skacze 4–10 m za osłonę (przysiad 0,35 s), serie 3×7; odwłok ×1,8                                              | trafić odwłok, strzał w lądowaniu                     | prymitywy (`SpiderView`)       |
| Mech-strażnik (`sentinelMech`, elita)    | dystans ciężki      | 225     | Karabin 5×8 i co 8 s salwa 3 rakiet (35, zapowiedź 1 s); chłodnice na plecach ×2,5                                      | flanka na chłodnice, zestrzelić rakiety               | prymitywy (`SentinelMechView`) |
| Wieżyczka laserowa (`laserTurret`)       | nieruchoma          | 80      | Zapowiedź 0,8 s, wiązka 4 s na wysokości 1,15 m (8 co 0,3 s), obrót 35°/s, 2 s przegrzania                              | kucnąć lub ślizgnąć się pod wiązką                    | prymitywy (`LaserTurretView`)  |
| Łańcuchowiec (`chainer`)                 | wręcz, przyciąganie | 62      | Z 6–12 m zapowiedź 0,7 s i hak 25 m/s; trafiony gracz jest przyciągany do 2 m w 0,4 s, potem cios 17                    | zejść z linii, przerwać (≥ 15% HP w zapowiedzi)       | `enemy_chainer`                |
| Mnich Chóru (`monk`)                     | wręcz, unik         | 46      | Gdy celujesz w niego ≥ 0,15 s (6°) albo strzelisz: unik 2,5 m w bok, potem 3 s bez uników                               | zmylić strzałem, potem seria                          | `enemy_monk`                   |
| Szczur tunelowy (`tunnelRat`)            | wręcz, włazy        | 26      | Wychodzi z włazu 4–8 m od gracza (zapowiedź 0,8 s: krąg, iskry, metal); po 10 s bez kontaktu chowa się                  | patrzeć pod nogi, wręcz                               | `enemy_tunnelRat` (×0,5)       |
| Miażdżyciel (`crusher`)                  | wręcz ciężki        | 85      | Młot w ziemię (zapowiedź 0,9 s): fala 8 m/s do 5 m, 20 + spowolnienie 1,2 s; w powietrzu nie rani                       | skok nad falą                                         | `enemy_crusher` (×1,15)        |
| Miotacz (`flamer`)                       | dystans, ogień      | 60      | Z ≤ 7 m stożek ognia 35° przez 1,8 s (5 co 0,3 s) i podpalenie na 3 s                                                   | dystans, osłona                                       | `enemy_flamer`                 |
| Łapacz (`netter`)                        | dystans, sieć       | 48      | Z 5–12 m zapowiedź 0,5 s i sieć po łuku: bezruch 1,5 s (cios ostrzem przecina), odnowienie 8 s                          | doskok przy rzucie, przeciąć ostrzem                  | `enemy_netter`                 |
| Kolos (`colossus`)                       | wręcz ciężki, rzut  | 90      | Z 6–22 m zapowiedź 1 s (bryła nad głową), rzut skrzynią po łuku: wybuch 28 w promieniu 2,5 m; odnowienie 6 s            | zejść z kręgu, osłona, strzał w głowę                 | `enemy_colossus` (×1,12)       |
| Bastion (`bastion`)                      | dystans, bariera    | 70      | Łuk bariery 4×2 m przed nim blokuje pociski gracza z przodu; emiter na plecach (30 HP) zdjęty = 8 s bez bariery         | flanka na emiter, wejście z boku                      | `enemy_bastion`                |
| Znacznik (`spotter`)                     | dystans, oznaczenie | 38      | Z 10–20 m laser: po 1,2 s w linii wzroku nakłada Oznaczenie (obrażenia ×1,3 na 5 s); nie strzela                        | zerwać linię wzroku, zabić pierwszego                 | `enemy_spotter`                |
| Zagłuszacz (`jammer`)                    | wręcz, strefa       | 55      | Kopuła 6 m wokół niego blokuje użycie mocy (bez zużycia energii)                                                        | walczyć bronią, zabić z dystansu                      | `enemy_jammer`                 |
| Pochłaniacz (`absorber`)                 | wręcz, pochłanianie | 64      | Pociski gracza ładują zbiornik zamiast ranić; po limicie 60 lub 2 s przerwy wybuch do 30 w 3,5 m; ostrze rani normalnie | ostrze albo przerwa w strzelaniu                      | `enemy_absorber`               |
| Matka roju (`broodMother`)               | wręcz, rozpad       | 80      | Po śmierci rozpada się na 3 Pełzacze                                                                                    | rozrzut / obszar, dystans                             | `enemy_broodMother`            |
| Wieżyczka Inżyniera (`engineerTurret`)   | nieruchoma          | 40      | Wieżyczka stawiana przez Inżyniera, tylko z jego rąk (`missionOnly`)                                                    | zniszczyć                                             | `enemy_turret`                 |

Modele bossów: Szef ochrony `enemy_security_chief`, Dyrektor Orbis `enemy_orbis_director`, Dowódca Orbis `enemy_orbis_lead`.

Bossowie: Dr Lind (pchnięcie, bariera, chwyt, przyzywanie), Szef ochrony (ciężkie ciosy), Dyrektor Orbis
i Dowódca oddziału Orbis (wachlarz pocisków + hakowanie).

## Co się pokrywa

1. **Szturmowiec, Łowca i Rozstrojony** — ten sam model i zachowanie „dobiec i uderzyć”, różnią się tylko liczbami
   (prędkość, HP, flanka). Dla gracza to jeden wróg.
2. **Strzelec i Ochroniarz Helixy** — to samo zachowanie; słabość na ostrze nie jest widoczna, dopóki się jej nie
   sprawdzi.
3. **Dron i Haker** — ten sam kadłub, ale inne zachowanie (to jest w porządku). Rodzina latająca ma tylko te dwa.
4. **Sanitariusz nie leczy** — mimo nazwy rzuca truciznę. Żaden wróg nie wspiera innych wrogów.

## Czego brakuje

- **Wypłaszania z osłony** — brak granatnika; schowany gracz jest bezpieczny (poza flanką Łowcy).
- **Wsparcia wrogów** — nikt nie leczy, nie daje tarczy, nie wzmacnia.
- **Ognia przygważdżającego** — brak ciężkiego karabinu z długim ogniem.
- **Zagrożenia „zabij, zanim dobiegnie”** — brak kamikadze.
- **Presji „rozglądaj się”** — brak wroga niewidzialnego lub teleportującego się.
- **Przyzywania poza bossami.**

## Propozycja rodzin (do rozmowy z Gracjanem)

| Rodzina            | Rdzeń       | Warianty                                                                                                                                                                           |
| ------------------ | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Napastnicy (wręcz) | Szturmowiec | Łowca — inny RUCH, nie liczby (zryw i doskok przy flance); Rozstrojony — połączyć z Łowcą albo dać chaotyczny, nieprzewidywalny ruch; nowy **Kamikadze**                           |
| Ciężcy             | Egzekutor   | Tarczownik, Chimera; nowy **Taran** (szarża w linii prostej, unik doskokiem)                                                                                                       |
| Strzelcy           | Strzelec    | Snajper; Ochroniarz z widoczną płytą pancerza z przodu (żeby słabość na ostrze było widać); nowi **Granatnik** (wypłasza z osłony) i **Ciężki karabin** (długi ogień, wolny obrót) |
| Wsparcie           | Sanitariusz | Sanitariusz — prawdziwe leczenie wrogów (mgłę przenieść do nowego wroga); nowy **Osłaniacz** (tarcza dla najbliższego wroga)                                                       |
| Maszyny            | Wieżyczka   | Dron, Haker; nowy **Rój mini-dronów** (dużo, słabe — idealne pod EMP ER-7)                                                                                                         |

Zasada przy dokładaniu: każdy nowy wróg albo wariant musi wymagać **innej reakcji gracza** (inna kontra, inne
ustawienie), nie tylko innych liczb.

## Decyzje właściciela (2026-12-08)

- Podział na rodziny z tabeli wyżej — **zaakceptowany**.
- **Zrobione (B-Z9):** osobne modele `enemy_hunter`, `enemy_rozstrojony`, `enemy_hacker`, `enemy_orbis_director`, `enemy_orbis_lead`, `enemy_security_chief` (kolumna „Model” w tabeli, opis w `docs/systems/enemies.md`).
- Wrogowie w rodzinie **mogą mieć podobne zachowanie, ale modele muszą się znacząco różnić** (rozpoznanie po
  sylwetce z 20 m). Pierwszy krok: osobne modele dla wrogów, którzy dziś dzielą model — Łowca, Rozstrojony
  (dziś `enemy_trooper`), Haker (`enemy_drone`), bossowie Orbis (`enemy_sniper`) i Szef ochrony (`enemy_executor`).
- Nowi wrogowie (Kamikadze, Taran, Granatnik, Ciężki karabin, Osłaniacz, Rój mini-dronów) oraz zmiana Sanitariusza
  na leczącego — kolejny etap, po modelach.
