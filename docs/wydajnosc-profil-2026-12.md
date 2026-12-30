# Wydajność: profil i optymalizacja, XII 2026

Cel: więcej klatek bez zmiany wyglądu. Baza pierwszego pomiaru to commit `79bbbf5e`, stan po to gałąź `wydajnosc` po scaleniu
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

| Mapa            | Śr. klatka, ms                 | Najcięższy kadr, ms                | CPU, ms                        | GPU, ms                        | Wywołania                     | Walka p99, ms                       | Walka max, ms                 | Kompilacje w walce | Start, s                      |
| --------------- | ------------------------------ | ---------------------------------- | ------------------------------ | ------------------------------ | ----------------------------- | ----------------------------------- | ----------------------------- | ------------------ | ----------------------------- |
| run1            | 4,9 (4,4–5,5) → 2,7 (2,6–2,7)  | 8,8 (8,6–8,9) → 4,5 (4,1–4,8)      | 4,7 (4,4–5,1) → 2,4 (2,4–2,5)  | 4,6 (4,2–4,9) → 2,3 (2,3–2,4)  | 683 → 533                     | 23,8 (12,0–35,6) → 10,1 (9,3–10,8)  | 133 (20–247) → 17 (12–22)     | 6 (5–6) → 0        | 4,7 (4,3–5,0) → 3,3 (2,8–3,8) |
| run2            | 5,4 (5,2–5,7) → 3,7            | 8,4 (8,3–8,5) → 6,0 (5,8–6,2)      | 5,5 (5,4–5,5) → 3,6 (3,5–3,6)  | 5,3 (5,2–5,3) → 3,4 (3,4–3,5)  | 731 → 678                     | 21,9 (17,8–26,0) → 21,8 (21,4–22,1) | 26 (22–30) → 27 (27–28)       | 0 → 0              | 3,8 (3,4–4,2) → 3,5 (3,4–3,6) |
| run3            | 4,4 (4,3–4,5) → 3,3 (3,3–3,4)  | 6,0 (5,7–6,3) → 5,9 (5,3–6,5)      | 4,3 (4,1–4,6) → 3,4 (3,1–3,8)  | 4,2 (4,0–4,4) → 3,2 (2,9–3,6)  | 601 → 526                     | 19,9 (15,0–24,9) → 15,9 (9,8–22,0)  | 26 (21–32) → 49 (17–82)       | 0 → 0              | 3,7 (3,3–4,0) → 2,9 (2,9–3,0) |
| run4            | 6,6 (6,0–7,3) → 3,9 (3,3–4,6)  | 10,7 (8,8–12,6) → 6,5 (4,7–8,3)    | 6,7 (6,3–7,0) → 4,0 (3,3–4,7)  | 6,2 (5,9–6,5) → 3,7 (3,2–4,2)  | 781 → 645 (643–648)           | 33,1 (20,7–45,5) → 16,8 (16,7–16,8) | 525 (432–619) → 378 (369–388) | 0 → 0              | 2,8 (2,7–2,9) → 3,4 (2,9–4,0) |
| run5            | 7,9 (5,7–10,1) → 6,2 (6,0–6,5) | 11,7 (8,5–15,0) → 12,0 (10,6–13,4) | 8,0 (5,9–10,0) → 6,3 (6,1–6,5) | 7,5 (5,6–9,3) → 5,7            | 621 (620–622) → 533 (532–534) | 33,7 (33,5–33,9) → 32,6 (24,9–40,4) | 42 (40–44) → 58 (46–69)       | 7 → 0              | 4,7 (4,3–5,1) → 6,4 (6,3–6,5) |
| run6            | 6,8 (6,2–7,3) → 4,4 (4,0–4,8)  | 10,1 (9,4–10,8) → 6,5 (5,8–7,2)    | 6,6 (6,3–7,0) → 4,5 (4,2–4,7)  | 6,2 (5,9–6,6) → 4,3 (4,0–4,5)  | 568 → 553                     | 21,6 (20,3–23,0) → 17,3 (16,3–18,2) | 25 (24–26) → 20 (19–21)       | 0 → 0              | 4,4 (4,0–4,7) → 4,1 (3,9–4,2) |
| run7            | 6,8 (6,1–7,5) → 4,7            | 9,0 (8,8–9,1) → 7,4 (7,3–7,5)      | 7,0 (6,1–7,8) → 4,6            | 6,3 (5,7–6,8) → 4,3            | 631 → 622                     | 22,4 (18,5–26,4) → 18,0 (16,0–20,1) | 26 (22–31) → 22 (20–25)       | 0 → 0              | 4,1 (3,9–4,2) → 4,0 (3,9–4,1) |
| run8            | 7,2 (6,9–7,6) → 4,9 (4,9–5,0)  | 10,5 (9,5–11,4) → 8,3 (8,0–8,6)    | 7,3 (7,0–7,5) → 4,8 (4,7–4,9)  | 6,5 (6,2–6,7) → 4,3 (4,1–4,4)  | 676 → 575                     | 19,7 (18,8–20,5) → 16,8 (15,6–18,0) | 24 (23–25) → 19 (18–20)       | 0 → 0              | 3,9 (3,6–4,2) → 3,8 (3,8–3,9) |
| run9            | 9,5 (5,8–13,1) → 3,8 (3,4–4,2) | 13,4 (9,3–17,5) → 7,9 (5,4–10,5)   | 9,4 (5,8–13,0) → 3,8 (3,4–4,1) | 8,4 (5,5–11,3) → 3,5 (3,2–3,8) | 716 (715–717) → 585           | 27,3 (15,5–39,2) → 21,9 (21,6–22,3) | 34 (18–50) → 25               | 0 → 0              | 4,6 (3,8–5,4) → 4,4 (3,2–5,6) |
| run10           | 6,4 (6,1–6,8) → 6,0 (5,9–6,1)  | 9,6 (9,4–9,9) → 7,7 (7,5–7,8)      | 6,1 (5,9–6,3) → 5,8 (5,6–6,0)  | 5,5 (5,2–5,7) → 5,1 (4,9–5,3)  | 349 (348–349) → 350           | 26,6 (26,1–27,0) → 25,4 (24,9–25,9) | 30 (30–31) → 46 (30–62)       | 0 → 0              | 6,1 (5,8–6,4) → 6,0 (5,9–6,2) |
| run11           | 8,6 (6,3–10,9) → 6,5 (5,7–7,4) | 12,1 (8,7–15,6) → 10,4 (9,5–11,4)  | 8,6 (6,4–10,9) → 6,5 (5,6–7,3) | 7,9 (6,1–9,7) → 5,8 (5,1–6,5)  | 578 → 494                     | 26,0 (18,2–33,8) → 22,0 (16,6–27,4) | 32 (24–39) → 27 (22–33)       | 0 → 0              | 5,2 (4,3–6,2) → 6,1 (6,1–6,2) |
| run12           | 4,6 (3,0–6,1) → 2,8 (2,3–3,2)  | 7,5 (4,9–10,0) → 4,6 (4,0–5,1)     | 4,5 (2,9–6,0) → 2,8 (2,4–3,3)  | 4,2 (2,8–5,5) → 2,6 (2,2–3,0)  | 512 → 399                     | 13,4 (10,8–15,9) → 10,1 (9,7–10,6)  | 20 (18–21) → 18 (15–21)       | 0 → 0              | 3,2 (2,5–3,8) → 3,1 (2,9–3,2) |
| run13           | 3,1 (3,0–3,2) → 2,8            | 4,6 → 3,9 (3,3–4,4)                | 3,0 (2,9–3,1) → 2,8            | 2,8 (2,7–3,0) → 2,5 (2,5–2,6)  | 344 → 344                     | 9,7 (9,4–9,9) → 8,3 (7,3–9,2)       | 13 (13–14) → 12 (11–13)       | 0 → 0              | 3,2 (3,1–3,4) → 3,4 (3,4–3,5) |
| run14           | 9,2 → 3,6 (3,5–3,6)            | 11,2 (10,9–11,4) → 6,1 (6,0–6,2)   | 9,3 (9,2–9,3) → 3,6            | 8,1 (8,0–8,1) → 3,0 (3,0–3,1)  | 1132 → 578                    | 17,8 (17,0–18,6) → 11,6 (11,2–11,9) | 22 (22–23) → 15 (15–16)       | 0 → 0              | 3,4 (3,0–3,9) → 3,2 (3,2–3,3) |
| run15           | 5,5 (5,4–5,6) → 2,5            | 7,3 → 5,0 (4,9–5,2)                | 5,5 (5,4–5,6) → 2,4 (2,4–2,5)  | 5,2 (5,1–5,4) → 2,2 (2,2–2,3)  | 727 → 464                     | 14,0 → 10,2 (9,8–10,5)              | 17 (15–20) → 13 (12–13)       | 0 → 0              | 2,7 (2,3–3,1) → 2,5 (2,5–2,6) |
| run16           | 7,9 → 2,5 (2,5–2,6)            | 9,9 (9,8–10,0) → 5,1 (4,9–5,3)     | 7,9 → 2,5                      | 7,6 → 2,3                      | 1050 → 450                    | 16,8 (16,7–16,9) → 9,8 (9,6–10,0)   | 23 → 15 (14–16)               | 0 → 0              | 2,6 → 2,8                     |
| run17           | 2,0 → 1,5                      | 3,5 → 3,0                          | 2,0 → 1,4 (1,4–1,5)            | 1,8 (1,7–1,8) → 1,3 (1,2–1,3)  | 378 → 358                     | 8,1 (7,7–8,6) → 6,5                 | 12 (11–14) → 10               | 0 → 0              | 2,3 → 2,4 (2,4–2,5)           |
| run18           | 3,3 (3,3–3,4) → 2,3 (2,2–2,3)  | 4,8 (4,8–4,9) → 3,9 (3,9–4,0)      | 3,4 (3,3–3,4) → 2,3 (2,2–2,3)  | 3,1 (3,0–3,1) → 2,1 (2,0–2,1)  | 599 → 570                     | 10,5 (10,1–11,0) → 8,8 (8,8–8,9)    | 14 (14–15) → 12               | 0 → 0              | 3,2 (3,1–3,3) → 3,4           |
| run19           | 5,2 (5,1–5,2) → 1,9            | 7,0 (6,9–7,0) → 3,6 (3,3–3,8)      | 5,1 (5,1–5,2) → 1,8 (1,8–1,9)  | 4,9 (4,8–5,0) → 1,7            | 599 → 313                     | 12,6 (12,2–13,0) → 8,8 (8,5–9,1)    | 17 → 11                       | 0 → 0              | 2,4 → 2,5                     |
| run20           | 5,5 (5,4–5,6) → 2,1 (2,1–2,2)  | 7,2 (7,1–7,2) → 3,8 (3,8–3,9)      | 5,5 (5,4–5,6) → 2,1 (2,1–2,2)  | 5,2 (5,1–5,2) → 2,0 (1,9–2,0)  | 695 → 395                     | 13,1 (12,7–13,5) → 8,9 (8,4–9,3)    | 17 (17–18) → 13 (13–14)       | 0 → 0              | 3,4 (3,3–3,5) → 3,5 (3,5–3,6) |
| run21           | 2,9 → 1,5                      | 4,1 → 2,8 (2,7–2,8)                | 2,8 (2,8–2,9) → 1,4            | 2,6 → 1,3 (1,2–1,3)            | 387 → 253                     | 9,0 (8,6–9,3) → 7,1 (6,8–7,3)       | 11 (11–12) → 9                | 0 → 0              | 2,3 (2,3–2,4) → 2,4 (2,4–2,5) |
| run22           | 4,7 (4,6–4,9) → 2,0 (1,9–2,0)  | 6,2 (6,0–6,5) → 3,6 (3,5–3,7)      | 4,7 (4,5–4,9) → 2,0 (1,9–2,0)  | 4,4 (4,3–4,5) → 1,8 (1,8–1,9)  | 629 → 389                     | 12,9 (12,5–13,3) → 9,1 (8,5–9,8)    | 20 (20–21) → 11               | 5 → 0              | 2,7 (2,6–2,7) → 2,9           |
| run23           | 13,4 (13,4–13,5) → 4,2         | 16,1 (15,7–16,6) → 6,9 (6,9–7,0)   | 13,4 (13,2–13,5) → 4,2         | 12,3 (12,2–12,3) → 3,5         | 1670 → 719                    | 23,5 (23,4–23,6) → 13,9 (13,7–14,1) | 27 (27–28) → 17 (16–17)       | 0 → 0              | 2,9 (2,8–2,9) → 3,1           |
| run24           | 4,7 (4,6–4,7) → 2,5            | 6,2 (6,1–6,2) → 3,8 (3,7–4,0)      | 4,7 (4,6–4,7) → 2,5            | 4,4 (4,3–4,4) → 2,3 (2,2–2,3)  | 657 → 493                     | 11,8 (11,7–11,8) → 9,3 (9,1–9,6)    | 15 → 11                       | 0 → 0              | 2,8 (2,8–2,9) → 3,0           |
| run25           | 4,5 → 2,9 (2,8–2,9)            | 6,5 (6,4–6,6) → 5,4 (5,3–5,5)      | 4,5 (4,4–4,5) → 2,9 (2,8–2,9)  | 4,2 → 2,7                      | 684 → 569                     | 10,8 (10,5–11,1) → 9,4 (9,3–9,6)    | 15 → 13 (13–14)               | 0 → 0              | 2,7 (2,6–2,7) → 2,8 (2,8–2,9) |
| run26           | 10,0 (9,9–10,1) → 3,6          | 12,7 (12,7–12,8) → 6,6             | 10,0 (9,9–10,0) → 3,5          | 9,1 (9,0–9,1) → 3,1 (3,1–3,2)  | 1325 → 660                    | 19,4 (19,3–19,5) → 12,0 (11,6–12,4) | 21 → 15 (14–15)               | 1 → 0              | 2,7 → 3,0                     |
| run27           | 2,3 (2,3–2,4) → 1,7            | 3,9 (3,8–4,0) → 3,3 (3,3–3,4)      | 2,3 (2,3–2,4) → 1,7            | 2,1 (2,1–2,2) → 1,5            | 416 → 370                     | 8,6 (8,0–9,2) → 7,1 (7,0–7,2)       | 11 (11–12) → 10 (9–11)        | 0 → 0              | 3,2 (3,1–3,2) → 3,4           |
| run28           | 5,1 → 3,2                      | 7,3 → 5,4                          | 5,1 → 3,2 (3,2–3,3)            | 4,8 → 3,0 (3,0–3,1)            | 813 (812–814) → 721           | 13,5 (12,8–14,1) → 10,6 (10,2–10,9) | 16 → 15 (15–16)               | 0 → 0              | 3,5 (3,3–3,7) → 3,6           |
| run29           | 4,6 (4,5–4,6) → 2,9            | 6,9 (6,8–6,9) → 5,1 (5,1–5,2)      | 4,6 (4,5–4,6) → 2,9            | 4,3 → 2,7                      | 837 → 642                     | 13,4 (13,0–13,8) → 9,8 (9,2–10,4)   | 16 (15–17) → 14               | 0 → 0              | 3,1 (3,1–3,2) → 3,3           |
| run30           | 5,1 (5,0–5,1) → 3,3 (3,2–3,3)  | 7,3 (7,2–7,3) → 5,5                | 5,1 → 3,3                      | 4,8 → 3,1 (3,0–3,1)            | 805 (804–805) → 692           | 14,4 (14,2–14,7) → 11,0 (10,7–11,3) | 19 → 14                       | 0 → 0              | 3,5 (3,4–3,6) → 3,6           |
| boss1           | 1,8 → 1,5 (1,4–1,5)            | 3,5 (3,5–3,6) → 3,1                | 1,7 → 1,4 (1,3–1,4)            | 1,5 → 1,2                      | 209 → 209                     | 6,0 (5,7–6,3) → 6,0 (5,9–6,0)       | 30 (9–52) → 8 (8–9)           | 1 → 0              | 2,0 (1,9–2,1) → 2,0           |
| boss2           | 3,1 → 2,4                      | 5,8 (5,7–5,9) → 4,7 (4,7–4,8)      | 3,1 → 2,4 (2,3–2,4)            | 2,8 → 2,1 (2,1–2,2)            | 493 → 456                     | 9,9 (9,3–10,4) → 8,6 (8,5–8,7)      | 14 (13–14) → 11               | 1 → 0              | 2,5 → 2,7                     |
| boss3           | 4,5 (4,5–4,6) → 2,3 (2,3–2,4)  | 6,5 (6,1–6,9) → 4,3 (4,3–4,4)      | 4,5 (4,4–4,5) → 2,3 (2,2–2,3)  | 4,2 → 2,1 (2,0–2,1)            | 565 (564–565) → 437           | 11,9 (11,0–12,7) → 8,8 (8,3–9,4)    | 34 (34–35) → 32               | 0 → 0              | 2,4 → 2,6                     |
| boss4           | 1,8 → 1,5                      | 3,1 (3,1–3,2) → 3,0 (2,9–3,0)      | 1,7 → 1,4                      | 1,5 → 1,2                      | 244 → 244                     | 6,3 (5,9–6,7) → 6,0 (5,3–6,7)       | 9 → 8 (7–9)                   | 0 → 0              | 2,0 (1,9–2,0) → 2,0           |
| boss5           | 1,8 (1,7–1,8) → 1,6            | 3,2 (3,0–3,4) → 3,1                | 1,6 (1,5–1,6) → 1,3 (1,2–1,3)  | 1,4 (1,3–1,5) → 1,2            | 170 (169–171) → 167           | 7,0 (6,6–7,3) → 6,1 (5,9–6,3)       | 20 (11–29) → 10 (9–11)        | 2 → 0              | 2,5 (2,5–2,6) → 2,6           |
| boss6           | 2,9 (2,8–3,0) → 2,3 (2,2–2,3)  | 4,6 (3,7–5,5) → 4,5 (4,4–4,5)      | 2,8 → 2,1 (2,0–2,2)            | 2,4 (2,3–2,5) → 1,9 (1,8–2,0)  | 358 → 340                     | 9,0 (8,7–9,4) → 9,7 (9,4–10,0)      | 11 → 12 (11–12)               | 0 → 0              | 2,5 (2,2–2,9) → 2,4 (2,4–2,5) |
| hub             | 9,5 → 7,9 (7,8–8,1)            | 11,3 (11,2–11,5) → 9,5             | 7,5 (7,5–7,6) → 5,9 (5,8–5,9)  | 8,2 (8,2–8,3) → 6,5 (6,4–6,6)  | 924 (923–924) → 856 (855–856) | – → –                               | – → –                         | – → –              | 5,0 (4,6–5,4) → 4,7           |
| m01-maszty      | 4,6 (4,5–4,8) → 4,8            | 5,6 (5,4–5,8) → 5,6 (5,5–5,6)      | 2,5 (2,5–2,6) → 2,2            | 4,0 (3,9–4,1) → 4,3            | 323 (322–324) → 303           | – → –                               | – → –                         | – → –              | 2,2 (2,2–2,3) → 2,3           |
| m07-nocny-dyzur | 5,7 (5,6–5,8) → 5,7 (5,6–5,7)  | 7,3 → 6,8                          | 3,4 (3,3–3,5) → 2,9 (2,9–3,0)  | 5,2 (5,1–5,2) → 5,1 (5,0–5,2)  | 469 → 425                     | – → –                               | – → –                         | – → –              | 2,0 → 2,1 (2,0–2,1)           |
| m14-palacz      | 4,9 → 4,9 (4,5–5,2)            | 6,4 (6,2–6,6) → 5,4 (5,1–5,6)      | 2,7 → 2,5 (2,4–2,6)            | 4,2 (4,2–4,3) → 4,3 (4,1–4,5)  | 295 → 293                     | – → –                               | – → –                         | – → –              | 2,3 → 2,3 (2,3–2,4)           |

### Po scaleniu talentów, minimapy i mentora

Drugi pomiar porównuje bieżącą grę bez tych optymalizacji i z nimi (kryjówka razem z mentorem, reszta map z talentami,
wieżyczkami i minimapą). Komputer był w tym czasie używany także do innych zadań, stąd większy rozrzut: pojedyncze
wysokie p99 na run2 i run8 nie powtórzyły się w drugim przebiegu. run10 i run13 zostają bez istotnej zmiany.

| Mapa       | Śr. klatka, ms                   | Najcięższy kadr, ms                 | CPU, ms                          | GPU, ms                          | Wywołania           | Walka p99, ms                       | Walka max, ms             | Kompilacje w walce | Start, s                      |
| ---------- | -------------------------------- | ----------------------------------- | -------------------------------- | -------------------------------- | ------------------- | ----------------------------------- | ------------------------- | ------------------ | ----------------------------- |
| run1       | 5,4 (4,5–6,3) → 2,5 (2,4–2,5)    | 8,7 (5,8–11,6) → 4,0 (3,9–4,1)      | 5,3 (4,5–6,1) → 2,5 (2,4–2,5)    | 5,0 (4,3–5,8) → 2,3 (2,2–2,3)    | 683 → 533           | 16,9 (12,5–21,4) → 9,5 (9,3–9,7)    | 57 (39–75) → 12           | 0 → 0              | 5,1 (2,7–7,4) → 3,1 (2,9–3,2) |
| run2       | 8,2 (6,7–9,6) → 4,3 (4,1–4,4)    | 14,2 (8,5–19,9) → 6,5 (6,1–7,0)     | 8,4 (6,8–10,0) → 4,2 (4,0–4,3)   | 8,0 (6,6–9,3) → 4,1 (3,9–4,2)    | 731 → 678           | 27,5 (22,2–32,8) → 54,5 (15,6–93,3) | 31 (27–36) → 71 (21–121)  | 0 → 0              | 4,8 (3,4–6,2) → 3,6 (3,6–3,7) |
| run3       | 7,5 (7,4–7,6) → 5,0 (4,8–5,2)    | 10,1 (9,9–10,2) → 7,2 (7,2–7,3)     | 7,6 (7,4–7,8) → 5,0 (4,9–5,2)    | 7,3 (7,1–7,4) → 4,9 (4,7–5,1)    | 602 → 527 (526–527) | 23,2 (22,2–24,2) → 18,4 (18,0–18,8) | 35 (32–38) → 27 (25–30)   | 0 → 0              | 4,8 (4,6–4,9) → 5,3 (5,1–5,4) |
| run5       | 8,4 (8,3–8,5) → 5,4 (5,3–5,5)    | 11,7 (11,6–11,8) → 8,4 (8,3–8,5)    | 8,6 (8,4–8,7) → 5,4 (5,3–5,6)    | 8,2 (8,1–8,2) → 5,2 (5,0–5,3)    | 621 (620–622) → 532 | 24,1 (22,8–25,4) → 18,8 (18,2–19,3) | 31 (26–36) → 23 (22–24)   | 0 → 0              | 5,1 (5,0–5,2) → 5,2 (5,0–5,5) |
| run6       | 6,6 (6,2–6,9) → 4,5 (3,3–5,7)    | 10,0 (9,6–10,4) → 7,5 (7,4–7,6)     | 6,5 (6,2–6,9) → 4,6 (3,2–5,9)    | 6,4 (5,9–6,8) → 4,3 (3,1–5,6)    | 570 (568–571) → 553 | 42,3 (25,3–59,3) → 19,1 (16,0–22,1) | 158 (55–261) → 29 (27–31) | 0 → 0              | 5,3 (5,1–5,4) → 5,5 (4,6–6,3) |
| run7       | 4,9 (4,5–5,4) → 3,9 (3,7–4,2)    | 8,4 (6,3–10,6) → 4,5 (3,2–5,9)      | 5,0 (4,3–5,7) → 3,9 (3,7–4,0)    | 4,7 (4,1–5,4) → 3,7 (3,5–3,9)    | 631 → 620 (619–622) | 23,0 (22,5–23,6) → 18,4 (16,6–20,2) | 36 (33–40) → 26 (25–27)   | 0 → 0              | 4,7 (3,2–6,3) → 4,6 (3,2–6,0) |
| run8       | 5,9 (5,4–6,4) → 3,6 (3,0–4,2)    | 11,3 (7,5–15,1) → 5,5 (5,2–5,9)     | 6,0 (5,6–6,3) → 3,6 (2,9–4,3)    | 5,7 (5,3–6,0) → 3,4 (2,8–4,1)    | 677 (676–677) → 575 | 16,4 (15,7–17,1) → 19,6 (8,8–30,5)  | 27 (24–31) → 42 (15–69)   | 0 → 0              | 5,6 (3,7–7,6) → 3,2 (3,0–3,4) |
| run9       | 6,7 (6,2–7,1) → 3,3 (2,9–3,6)    | 10,6 (9,6–11,7) → 6,4 (6,2–6,5)     | 6,6 (6,4–6,9) → 3,2 (2,8–3,5)    | 6,4 (6,2–6,5) → 3,0 (2,7–3,3)    | 715 → 585           | 19,2 (17,9–20,5) → 15,5 (11,0–19,9) | 25 (24–26) → 23 (18–29)   | 0 → 0              | 4,3 (3,3–5,3) → 4,1 (3,9–4,3) |
| run10      | 2,5 (2,5–2,6) → 2,3 (2,2–2,5)    | 4,4 (3,0–5,9) → 2,5 (2,4–2,6)       | 2,4 (2,4–2,5) → 2,2 (2,1–2,3)    | 2,4 (2,3–2,4) → 2,1 (2,0–2,2)    | 347 → 349           | 14,8 (14,5–15,2) → 14,2 (10,9–17,5) | 23 (21–25) → 24 (19–28)   | 0 → 0              | 3,6 (3,3–3,9) → 3,9 (3,6–4,3) |
| run11      | 5,4 (4,5–6,2) → 3,0 (2,9–3,1)    | 8,4 (7,0–9,9) → 4,9 (4,8–5,0)       | 5,0 (4,0–6,1) → 2,9 (2,8–3,0)    | 4,8 (3,9–5,7) → 2,8 (2,6–2,9)    | 577 (575–578) → 494 | 25,6 (18,6–32,6) → 12,9 (10,0–15,7) | 38 (32–45) → 16 (14–18)   | 6 (5–7) → 0        | 4,7 (3,9–5,4) → 3,8 (3,7–3,8) |
| run12      | 3,8 (3,7–3,9) → 2,3 (2,2–2,3)    | 6,3 (3,9–8,6) → 2,5 (2,3–2,8)       | 3,7 → 2,2 (2,1–2,3)              | 3,6 → 2,1 (2,0–2,2)              | 512 → 399           | 19,0 (12,4–25,7) → 9,3 (8,8–9,9)    | 58 (20–95) → 16 (14–18)   | 6 → 0              | 2,6 (2,6–2,7) → 3,3 (2,6–4,0) |
| run13      | 3,3 (3,3–3,4) → 3,4              | 4,4 (4,1–4,8) → 4,4 (4,3–4,4)       | 3,3 (3,2–3,4) → 3,2 (3,1–3,3)    | 3,1 (3,0–3,2) → 3,0 (2,9–3,0)    | 344 → 344           | 10,8 (7,3–14,2) → 10,3 (7,9–12,8)   | 21 (17–26) → 22 (11–33)   | 7 → 0              | 3,2 (3,1–3,4) → 3,7 (3,2–4,2) |
| run23      | 14,2 (13,6–14,9) → 4,0 (3,8–4,1) | 17,2 (16,3–18,0) → 6,9              | 14,3 (13,5–15,2) → 3,9 (3,7–4,1) | 12,7 (12,0–13,3) → 3,4 (3,3–3,6) | 1670 → 719          | 31,8 (25,9–37,6) → 12,6 (12,3–13,0) | 36 (32–39) → 15           | 0 → 0              | 3,1 (3,0–3,1) → 3,3 (3,2–3,4) |
| run30      | 5,6 (4,5–6,7) → 3,0              | 8,2 (6,7–9,8) → 4,9 (4,8–5,0)       | 5,5 (4,4–6,7) → 2,9              | 5,3 (4,3–6,2) → 2,8 (2,7–2,8)    | 804 (804–805) → 692 | 15,4 (13,1–17,8) → 11,0 (10,6–11,4) | 19 (17–22) → 15 (15–16)   | 0 → 0              | 4,3 (3,7–4,8) → 3,6 (3,5–3,7) |
| boss3      | 4,3 (4,1–4,5) → 2,5 (2,2–2,7)    | 5,8 → 4,7 (4,2–5,2)                 | 4,2 (4,0–4,5) → 2,4 (2,1–2,6)    | 4,1 (3,9–4,3) → 2,2 (2,0–2,4)    | 565 → 451 (437–466) | 11,0 (10,6–11,5) → 9,5              | 16 (16–17) → 13 (12–13)   | 1 (0–1) → 0        | 2,6 (2,5–2,7) → 3,6 (2,6–4,6) |
| m01-maszty | 9,3 (5,3–13,2) → 5,4 (5,2–5,6)   | 11,3 (6,2–16,5) → 5,5 (5,1–5,9)     | 4,6 (2,9–6,3) → 2,7              | 8,0 (5,0–11,0) → 4,9 (4,7–5,1)   | 340 → 320           | – → –                               | – → –                     | – → –              | 2,9 (2,5–3,3) → 2,5 (2,5–2,6) |
| run14      | 10,5 (9,8–11,1) → 4,1 (3,9–4,4)  | 19,6 (11,1–28,1) → 5,1 (4,3–5,9)    | 10,4 (9,9–10,8) → 4,0 (3,9–4,2)  | 8,8 (8,4–9,3) → 3,4 (3,2–3,6)    | 1132 → 578          | 33,6 (17,1–50,0) → 11,7 (10,8–12,6) | 37 (21–52) → 15 (14–17)   | 0 → 0              | 4,6 (3,9–5,2) → 3,4 (3,2–3,6) |
| run4       | 7,2 (7,1–7,3) → 4,1 (3,3–4,9)    | 9,6 (9,3–9,9) → 6,0 (5,2–6,9)       | 7,1 (7,0–7,1) → 4,1 (3,2–4,9)    | 6,4 (6,4–6,5) → 3,8 (3,1–4,4)    | 784 → 643           | 18,5 (18,4–18,5) → 15,4 (15,2–15,6) | 28 (23–33) → 20 (19–21)   | 0 → 0              | 3,3 (3,1–3,5) → 3,6 (3,1–4,2) |
| hub        | 9,7 → 7,6 (7,5–7,7)              | 12,9 (12,8–12,9) → 10,4 (10,1–10,7) | 7,7 (7,7–7,8) → 5,7 (5,7–5,8)    | 9,1 (9,0–9,2) → 6,7 (6,6–6,7)    | 980 → 906           | – → –                               | – → –                     | – → –              | 5,8 (4,7–6,9) → 4,9 (4,8–5,0) |

### Dlaczego M01, M07 i M14 pokazują 4–5 ms

Te misje nie są cięższe od map runu. Przy lekkiej scenie sterownik obniża zegar karty, więc ta sama praca trwa dłużej.
Pomiar z 26 XII z odczytem zegara, średnia z kadrów mapy; cykle to milisekundy razy zegar. Komputer liczył wtedy także
inne zadania, dlatego same milisekundy są wyższe niż w tabelach powyżej.

| Mapa  | GPU, ms | Zegar, GHz | Praca, mln cykli | w tym kolor | Wywołania |
| ----- | ------- | ---------- | ---------------- | ----------- | --------- |
| M01   | 8,2     | 0,57       | 4,7              | 1,5         | 317       |
| M07   | 9,3     | 0,66       | 6,4              | 2,1         | 435       |
| M14   | 8,8     | 0,70       | 6,1              | 2,1         | 293       |
| run1  | 5,6     | 1,77       | 9,9              | 5,9         | 564       |
| run12 | 5,4     | 1,53       | 8,5              | 4,9         | 430       |
| run30 | 6,3     | 1,65       | 10,5             | 6,6         | 736       |

Misje wykonują o 25–55% mniej pracy niż te mapy, więc nie ma w nich nic do odchudzenia bez zmiany obrazu.
`tools/perf/maps.mjs` zapisuje teraz zegar obok czasu GPU.

## Co dało zysk

| Zmiana                                                                                        | Pomiar                                                                     |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Jedno przejście drzewa sceny na klatkę (`FrameScene`)                                         | run14 14,7 → 11,3 ms, run23 21,2 → 15,0 ms                                 |
| Osobny materiał maski na rodzaj obiektu, zamrożona statyka, cywil i więzień jako jedna siatka | run14 11,3 → 5,7 ms, run23 15,0 → 5,6 ms, run26 12,5 → 5,9 ms              |
| Plamy lamp i poświaty szyldów jako instancje                                                  | run26 5,9 → 4,2 ms, run30 816 → 709 wywołań; run14 bez zysku               |
| Kafle tuszu w kompozycji                                                                      | zintegrowana karta, run30: kompozycja 55,7 → 36,8 ms, potok 93,3 → 76,8 ms |
| Postacie poza kadrem śpią                                                                     | procesor zwolniony 4×: run14 41 → 34 ms; run12 i run28 w granicach szumu   |
| Rozgrzewka wrogów i tekstur                                                                   | klatka z pierwszym wrogiem 250–420 → ok. 50 ms                             |
| Wybór kryjówki cywila bez liczenia trasy do każdego miejsca                                   | run4: klatka po pierwszym strzale 369–380 → 28–36 ms                       |
| Rozgrzewka perków, łuków, trafienia gracza, krwi, misji i areny                               | kompilacje w walce: 0 w 17 sprawdzonych scenach                            |
| Automatyczna rozdzielczość                                                                    | zintegrowana karta, run30: wysoka 13 → 38 kl./s, średnia 18 → 50 kl./s     |

## Pamięć

Siedem pokoi jednego runu, ten sam seed: tekstury na karcie 551 → 19 MB po wyjściu z pokoju, obiekty tekstur 147 → 34,
bufory 3501 → 1334, programy 416 → 208. Sterta JS jest podobna (235 → 268 MB) i przestaje rosnąć, gdy modele są
w pamięci podręcznej. Powrót do kryjówki przeładowuje stronę, więc tam nic się nie kumuluje.

## Zgodność obrazu

Te same kadry (do 24 na mapę) z zatrzymanym czasem: `main` ze spellami, talentami i minimapą kontra ta sama wersja po
optymalizacji. Liczy się najgorszy kadr mapy: odsetek pikseli różnych o więcej niż 2/255.

| Mapy                                            | Najgorszy kadr                  |
| ----------------------------------------------- | ------------------------------- |
| run1–run18, run20–run24, run26–run29            | najwyżej 0,005%                 |
| run19                                           | 0,007%                          |
| boss1, boss2, boss4, boss5, misje M01, M07, M14 | 0%                              |
| run25                                           | 0,02% (losowo także w bazie)    |
| boss6                                           | 0,6% (faza ruchu Bliźniaka)     |
| run30                                           | 1,5% (odbicie w wodzie)         |
| boss3                                           | 8,9% (faza ruchu wrogów)        |
| kryjówka                                        | 19,6% (odbicie w wodzie, blade) |

Różnice, które zostały świadomie:

- **Kryjówka i run30:** woda robi zdjęcie otoczenia raz, przy pierwszym rysowaniu. Dawniej robiła je przed wczytaniem
  tekstur, teraz po. Różnica powyżej 8/255 obejmuje 0,36% i 0,01% pikseli. Po wyłączeniu czekania na tekstury kryjówka
  zgadza się z bazą co do piksela.
  Po rozbudowie kryjówki o mentora kadry wypadają w innych miejscach, bez wody, i zgadzają się co do piksela.
- **boss3 i boss6:** Goliat, wieżyczka i Bliźniak są w innej fazie ruchu spoczynkowego, bo ich modele są gotowe wcześniej.
- **run25 (szczeliny w szafie) i boss6 (pas przy biurkach):** dwie powierzchnie mapy leżą w jednej płaszczyźnie, a wygrywa
  ta, której model wczytał się wcześniej. Zdarza się to także w bazie (run25: 1 z 9 wczytań, po zmianach 3 z 7). To
  usterka danych map, nie tej zmiany.
  Naprawione 26 XII: lica rozsunięte w modelach i bryłach wszystkich map (`docs/maps/qa.md`, audyt migotania).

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

## Druga runda: rdzenie, karta i wczytywanie (28 XII 2026)

Pytanie: czy przebudowa renderowania albo użycie większej liczby rdzeni i karty da więcej klatek. Baza to commit `7a2f3b63`, stan po to
gałąź `wydajnosc-2`. Sprzęt i narzędzie jak wyżej (Ryzen 7 7700, 16 wątków, RTX 4070).

### Co ogranicza grę dziś

- **Wątek gry** jest zajęty prawie w 100%, z czego 70–80% to wydawanie poleceń rysowania. Symulacja (Rapier i AI) to 0,5–1,2 ms
  na krok, ok. 10% klatki.
- **Proces karty** w przeglądarce zużywa na drugim rdzeniu 6–7 ms na klatkę, a sama karta ok. 5 ms. Te trzy etapy już pracują
  równolegle i są wyrównane, więc skrócenie jednego daje mało. Wywołanie rysowania obciąża dwa pierwsze (ok. 7 µs na każdym).
- **Zintegrowany Radeon:** 60–100 ms na klatkę w jakości wysokiej, wyłącznie piksele. Procesor nie ma tu znaczenia.

### Przed i po

Trzy przebiegi na zmianę, 1920 × 1080, jakość wysoka, bez synchronizacji z monitorem. Średnie, w nawiasie rozrzut. Równolegle
pracowały testy innego zadania, więc run2 i run5 mają większy rozrzut.

| Mapa     | Wczytanie, s                  | Śr. klatka, ms                | Wywołania | Walka śr., ms                       | Walka p99, ms                       | Walka max, ms             | Kompilacje w walce |
| -------- | ----------------------------- | ----------------------------- | --------- | ----------------------------------- | ----------------------------------- | ------------------------- | ------------------ |
| run2     | 5,7 (4,9–7,1) → 4,1 (3,2–4,7) | 7,5 (7,0–8,3) → 6,3 (5,6–7,0) | 539 → 365 | 13,4 (12,8–14,0) → 10,8 (9,8–11,6)  | 26,6 (24,1–28,4) → 23,3 (18,4–27,1) | 32 (29–34) → 27 (21–31)   | 0 → 0              |
| run5     | 4,3 (4,0–4,8) → 3,3 (3,1–3,5) | 6,0 (5,8–6,4) → 5,7 (5,3–5,9) | 499 → 382 | 11,6 (10,1–12,8) → 10,6 (10,2–10,8) | 21,5 (18,1–24,5) → 21,4 (21,1–22,0) | 119 (24–300) → 25 (25–26) | 6 → 0              |
| run11    | 5,0 (4,7–5,6) → 2,8 (2,5–3,2) | 4,9 (4,1–6,3) → 3,8 (2,6–4,4) | 478 → 403 | 9,5 (7,5–11,7) → 7,9 (6,2–8,7)      | 19,3 (16,9–23,9) → 15,9 (12,0–18,4) | 27 (22–33) → 27 (23–32)   | 6 → 0              |
| run30    | 4,6 (4,3–5,1) → 3,3 (3,1–3,8) | 4,4 (4,3–4,5) → 3,7 (3,7–3,8) | 627 → 510 | 8,9 (8,7–9,1) → 8,2 (8,0–8,4)       | 16,4 (16,1–16,6) → 15,7 (15,2–16,6) | 19 (19–19) → 20 (20–21)   | 0 → 0              |
| M07      | 3,9 (3,9–4,0) → 3,0 (2,8–3,2) | 3,9 (3,8–3,9) → 3,6 (3,5–3,6) | 384 → 335 | —                                   | —                                   | —                         | —                  |
| boss5    | 2,9 (2,8–3,2) → 2,3 (2,2–2,5) | 2,2 (2,2–2,3) → 1,9 (1,9–2,0) | 146 → 146 | 3,0 (2,9–3,0) → 2,7 (2,7–2,8)       | 8,1 (7,1–9,4) → 6,9 (6,6–7,5)       | 20 (13–34) → 12 (12–12)   | 4 → 0              |
| kryjówka | 7,5 (6,3–8,3) → 6,4 (5,6–7,3) | 7,7 (7,2–8,7) → 7,4 (6,4–8,1) | 695 → 500 | —                                   | —                                   | —                         | —                  |

Zakresy się nie nakładają dla: wczytywania (22–44% krócej, poza kryjówką), klatki na run2, run30, M07 i boss5 oraz walki na run2, run30
i boss5. Klatka na run5, run11 i w kryjówce mieści się w rozrzucie. Kompilacje w walce zniknęły we wszystkich przebiegach.

Procesor spowolniony 4×, run2: kadry 20,5 → 17,2 ms, walka p50 52 → 44 ms, start 15,8 → 10,5 s. Baza ma tu jeden przebieg, bo w drugim strona
padła (`Target crashed`). To samo zdarzyło się raz nowej wersji na zintegrowanym Radeonie i nie powtórzyło się w ośmiu kolejnych
uruchomieniach; przyczyny nie ustalono. Tempo na Radeonie jest bez zmian (run2, z synchronizacją: 52–73 klatki w 5 s w obu wersjach).

### Co dało zysk

| Zmiana                                                                | Pomiar                                                                        |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Dekodowanie naklejek w wątku przeglądarki (`bitmapTexture`)           | wysyłanie tekstur przy wczytywaniu run11 1283 → 140 ms, kryjówki 772 → 548 ms |
| Wspólne bufory statyki i `multiDraw` (`staticPool`, `DrawRuns`)       | run2 539 → 365 wywołań; bez neonów w puli byłoby 334                          |
| Puste pule poza listami, próbka smugi broni w rozgrzewce              | run5, run11 i boss5: kompilacje w walce 4–6 → 0                               |
| Nawigacja sojuszników z indeksem bloków, budowana przy wczytywaniu    | 73 pokoje razem 36,2 → 1,7 s; w M07 znika zacięcie 131–158 ms na początku gry |
| Gwar kryjówki liczony obrotem zamiast sinusa                          | 572–640 → 116–131 ms                                                          |
| Sprawdzanie danych trybów aren tylko w testach i trybie deweloperskim | część krótszego startu, osobno nie mierzona w A/B                             |

Koszt wspólnych buforów to pamięć karty: run2 16 → 21 MB, run30 39 → 48 MB, kryjówka po obejściu wszystkich pomieszczeń 167 → 202 MB.
Idą na kartę podczas wczytywania, więc zacięcia przy przechodzeniu między pomieszczeniami są takie same (trzy przebiegi na zmianę).

### Zgodność obrazu

Te same kadry co w pierwszej rundzie, baza kontra stan końcowy. Baza porównana ze sobą daje 0 różnych pikseli. Najgorszy kadr, piksele
różne o więcej niż 2/255: run2 0,004%, boss3 i run28 0,002%, run30 0,0003%, run33 0,0004%, run24 0,0002%, run5, M04 i kryjówka 0,0001%, run11, run17, M01, M07, M14, boss1, boss5 i boss6 poniżej 0,0001%. To pojedyncze piksele krawędzi: wypieczone wierzchołki zaokrąglają się w ostatnim bicie.
Pierwsza wersja puli osłabiała poświatę diod w run17 (0,7% pikseli, do 15/255), dlatego neony zostały poza pulą.

### Rdzenie procesora i duże przebudowy

| Pomysł                                        | Co wyszło                                                                                                                                                                                         | Decyzja                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Dekodowanie obrazów poza wątkiem gry          | zmierzone wyżej                                                                                                                                                                                   | wdrożone                       |
| Symulacja w osobnym wątku                     | na wątku gry zwalnia najwyżej 0,5–1,2 ms z 6–13 ms; kosztuje klatkę opóźnienia sterowania i kopiowanie stanu, bo widoki czytają obiekty symulacji wprost. `bench:ai`: 60 wrogów to 3,6 ms na krok | nie teraz                      |
| Rendering w osobnym wątku (`OffscreenCanvas`) | rysowanie to większość klatki i zostałoby jednym wątkiem; zysk nie większy niż przy przeniesieniu symulacji, a HUD i sceny korzystają z DOM                                                       | nie                            |
| Wątki w Rapierze                              | fizyka to ok. 0,5 ms na krok; wymagają `SharedArrayBuffer`, czyli nagłówków COOP/COEP na serwerze, i własnej kompilacji, a kolejność obliczeń zagraża powtórkom                                   | nie                            |
| WebGPU                                        | prototyp na geometrii run2 (541 siatek, 4 przebiegi), procesor na klatkę: WebGL 1,5–1,7 ms, WebGPU 2,2–2,4 ms, WebGPU z `RenderBundle` 1,5–1,6 ms                                                 | nie; brak zysku                |
| Tekstury KTX2                                 | nie zmierzone; mniej pamięci karty, ale stratna kompresja zmienia obraz                                                                                                                           | nie bez zgody na zmianę obrazu |

Przepisanie na WebGPU objęłoby 41 miejsc z `onBeforeCompile` w 29 plikach i 61 materiałów `ShaderMaterial` w 31 plikach. Prototyp miał zwykłe
materiały, bez tuszu i pogody. Warto wrócić do tematu, gdy scena będzie ograniczona liczbą postaci (kości i odrzucanie liczone na karcie),
a nie liczbą wywołań.

### Odrzucone i pozostawione

- **Neony w puli:** 334 zamiast 365 wywołań na run2, ale inna poświata.
- **Próg liczby wierzchołków w puli:** oszczędza pamięć kryjówki, ale oddaje większość zysku (1101 → 1389 wywołań w kadrze startowym).
- **Plakaty kryjówki** (`hubDecor.ts`): zrobione po scaleniu z interfejsem. Dekodują się poza wątkiem gry, a każdy plik wczytuje się raz (50 wczytań zamiast 110); obraz bez zmian.
- **Mapowanie obiektów w Rapierze** po każdym kroku: ok. 0,3 ms na klatkę, ale wymaga ingerencji w bibliotekę.
- **Tryb pomiarowy bez limitu klatek na zintegrowanej karcie** potrafi stanąć na 1–2,5 s w obu wersjach; z synchronizacją tego nie ma.

## Trzecia runda: piksele i wygładzanie (28 XII 2026)

Cel: lepszy obraz bez wydłużania klatki. Pomiar na zmianę nowy/stary w tej samej sesji, 1920 × 1080, jakość wysoka, zintegrowany Radeon.
Obraz porównany w tej samej zatrzymanej klatce (run2, run30, dla świateł także kryjówka).

| Zmiana                                                                                    | Pomiar                                          | Obraz                       |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------- | --------------------------- |
| Szukanie krawędzi tuszu liczone wektorowo, z wyjściem na gładkich płaszczyznach           | 16,2 → 10,1 ms (RTX 4070: 0,36 → 0,26 ms)       | różnica najwyżej 1/255      |
| Lampy poza zasięgiem lub zgaszone nie liczą połysku (`lightShaping`)                      | kolor na run30 40,6 → 30,6 ms; na RTX bez zmian | identyczny                  |
| Powieki i usta NPC w rozgrzewce                                                           | run30: kompilacja shadera w walce 1 → 0         | bez zmian                   |
| Wygładzanie krawędzi (FXAA) domyślnie włączone, bufor 8-bitowy sRGB                       | koszt ok. 8–12 ms; na RTX 0,06 ms               | gładkie kontury i neony     |
| Filtrowanie tekstur pod kątem 2/4/8× zależnie od jakości, także modele GLB (wcześniej 1×) | ok. 2–6 ms przebiegu koloru w jakości wysokiej  | ostrzejsze posadzki, ściany |

Całość, baza kontra wynik: RTX 4070 bez zmian (run5 3,17 → 3,05 ms, run30 4,20 → 4,25 ms, w granicach rozrzutu). Radeon:
zysk z pierwszych dwóch pozycji poszedł na wygładzanie i ostrość; różnica całości ginie w rozrzucie, bo ta sama wersja
potrafi mieć kompozycję 29 albo 45 ms zależnie od sesji (przyczyny nie ustalono).

Sprawdzone i odrzucone: `antialias: false` na płótnie (bez zysku), kafle tuszu 4 zamiast 8 px (bez różnicy), niższa
anizotropia maski kałuż (bez różnicy).
