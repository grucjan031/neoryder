# Bestiariusz

Album wrogów: odsłania się w miarę gry, pokazuje model 3D i mówi, jak z kim walczyć. Wejścia: przycisk „Bestiariusz” w menu głównym oraz zakładka na Ścianie trofeów w kryjówce.

## Dane

| Plik | Co zawiera |
| --- | --- |
| `src/data/bestiary/rules.json` | progi zabójstw (`identified`, `studied`; osobno zwykły, elita, boss) i wrogowie liczeni bez sprawcy (`countsWithoutKiller`) |
| `src/data/bestiary/families.pl.json` | rodziny w kolejności albumu i frakcje |
| `src/data/bestiary/entries.pl.json` | wpisy (`family`, `faction`, `line`, `counter`, `lore`) i lista `hidden` z powodami |
| `src/data/ui/bestiary.pl.json` | teksty ekranu |

Angielskie nakładki leżą pod `src/data/i18n/en/` w tych samych ścieżkach. Schematy: `src/progression/bestiarySchema.ts`.

Nazwa wroga pochodzi z `boss.name`, potem z `defeat.causes` (klucz `nameKey` albo identyfikator), potem z `range.enemies`. Pole `name` we wpisie ma tylko wróg, którego żadne z tych źródeł nie nazywa.

Nowy plik w `src/data/enemies/` wymaga wpisu albo pozycji w `hidden`; pilnuje tego `tests/unit/bestiary.test.ts`.

## Stany wpisu

| Stan | Warunek | Widać |
| --- | --- | --- |
| Nieznany | nigdy niespotkany | ciemna sylwetka, „???”, rodzina |
| Spotkany | pojawił się w walce | nazwa, model, zachowanie |
| Rozpoznany | 3 zabójstwa (elita i boss: 1) | kontra, słabości i odporności |
| Zbadany | 15 zabójstw (elita i boss: 3) | zapiski, zdrowie, obrażenia, prędkość |

Słabości, odporności i liczby wynikają wprost z danych wroga (`bestiaryCatalog.ts`); liczby są bazowe, bez modyfikatorów trudności.

## Zliczanie i zapis

`EnemyManager.spawn` emituje `enemy_spawned { id, enemyId }`. `BestiaryTracker` (`src/progression/bestiary.ts`) notuje spotkanie i liczy zabójstwa gracza oraz sojuszników.

- Run: tracker siedzi w `AchievementTracker`; przyrosty jadą w `RunAchievementProgress.bestiary` i dolicza je `MetaManager.applyRun`. Kontynuowany run je odtwarza.
- Misje: przyrosty są w zapisie podejścia (`MissionSave.bestiary`) i trafiają do meta po ukończeniu albo porażce.
- Areny, tydzień, freeplay i tryb bez końca: zapis po każdej fali, po rundzie i przy wyjściu. Podejścia treningowe (po komendach debug) się nie liczą.
- Sceny testowe, symulatory i wyzwanie dnia (nie zapisuje meta) nie liczą.

Meta: opcjonalne `bestiary: Record<string, number>` (0 = spotkany). `SAVE_VERSION` bez zmian; stary zapis wczytuje się bez tego pola.

Znacznik „Nowe” pamięta `localStorage` (`neoryder.bestiary.seen`), poza zapisem gry.

## Ekran

`src/ui/bestiary/`: lista rodzin z kafelkami, model na postumencie obok sylwetki człowieka 1,8 m i karta. Modele to widoki z gry napędzane udawanym wrogiem w spoczynku (`PreviewStage`); zmiana wroga zwalnia poprzedni widok, zamknięcie ekranu zwalnia renderer.

Sterowanie: mysz (klik, przeciąganie modelu), strzałki, Home, End, Q i E (rodzina), A i D (obrót), PageUp i PageDown (karta), Esc. Pad: nawigacja przestrzenna, LB i RB (rodzina), prawa gałka (obrót i przewijanie karty), B. Ograniczenie ruchu wyłącza samoczynny obrót.

## Debug

- `?bestiary=1&debug=1` otwiera album z menu głównego.
- Konsola (sceny z komendami meta): `bestiary all`, `bestiary reset`, `bestiary <id> <liczba>`.
