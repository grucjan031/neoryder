# Wrogowie v3 — jak robić strój

Cel: poziom Kane'a i Bliźniaczki dla każdego humanoida. Pancerz leży na ciele, tkanina ma fałdy, hełm siedzi na głowie,
a sprzęt jest do czegoś przymocowany. Wzorzec: `wzorzec.py` (Szturmowiec — płyty, Łowca — płaszcz). Narzędzia: `../enemy_kit.py`.

## Zasady wyglądu

1. **Sylwetka z 20 m.** Jeden duży znak roli (grzebień, kaptur, butle, maszt) widoczny w czarnym konturze z przodu i z boku.
   Znak bierze się z `docs/bestiariusz.md` (kolumna „Sylwetka”). Dwóch wrogów nie może mieć tego samego znaku.
2. **Żadnych lewitujących pudełek i desek.** Płyty z `k.shell`, poły z `k.coat`, peleryny z `k.cape`, hełmy z `k.hull` + `k.visor`.
   `k.block` tylko na drobiazgi (ładownice, klamry, gniazda) i zawsze z fazą.
3. **Trzy skale detalu:** duże bryły (sylwetka) → średnie (podział płyt, lamówki, pasy) → drobne (nity, przewody, diody).
   Drobne skupiaj w 2–3 miejscach (pierś, pas, plecy), resztę zostaw spokojną.
4. **Podział kolorów:** ok. 55% `RED`, 30% `DARK` (kombinezon, lamówki, tkanina), 10% akcent frakcji, 5% `GLOW`.
   Świecący wizjer musi mieć ciemną ramkę, inaczej ginie w czerwieni. Bez cyanu i magenty.
   Frakcje: Kurogane = czerwień; Bulwar = `AMBER`; Helixa i Chór = `SHELL` (biel); Orbis = `SHELL` + `GREEN`; Okazy = organiczne.
5. **Asymetria** w 1–2 miejscach (jeden naramiennik, bandolier, przewód) — inaczej postać wygląda jak pionek.
6. Czytelna z tyłu: plecy też mają temat.

## Zasady techniczne

- Układ: przód −Y, góra +Z, lewa strona +X, poza T. Ramię na z ≈ 1,441, y ≈ 0,066; pas 1,03; kolano 0,532; głowa 1,57–1,83.
- Nazwy węzłów wymagane przez testy i kod (`visor`, `baton_tip`, `chest_core`, `helmet`, węzły z list w
  `tests/unit/enemyModels*.test.ts`, `enemyVariantsZ10`, `enemySkeleton`) muszą istnieć i być **jedną siatką o jednym materiale**.
  Część z lamówką dostaje automatycznie drugą siatkę `<nazwa>_trim`.
- Budżet: **≤ 13 000 trójkątów** (ciało to 4000), cel 9–12 tys. Log wypisuje najcięższe części. Oszczędzaj na `rows/cols`, `count`,
  `sides`, `steps` i większym `facet`.
- Nic poniżej podłogi (z < 0) i nic nie przecina się rażąco w biegu ani w ataku. Sprawdź klipy `jog` i `attack`/`aim`.
- `modelScale`, hitboxy i dane wrogów bez zmian. Hitboxy wypieka się raz na końcu dla wszystkich.

## Pętla pracy

`bash <scratchpad>/zbuduj.sh <prefiks> <archetyp...>` buduje modele (po 3 naraz) i składa arkusz przód / 3/4 / tył
z prawdziwego silnika gry. Oglądaj arkusz po każdej zmianie.
