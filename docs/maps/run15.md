# Run15 — Klub PULS, nocna dyskoteka

Klub w podziemiach Sektora Nocnego tuż przed zamknięciem. Parkiet LED pulsuje,
DJ Szron gra „Noc Pulsu”, a goście tańczą, dopóki nie zobaczą broni. Potem
uciekają i chowają się za ladą, w lożach i w szatni. Ochrona Kurogane „ma zawsze
rację”, a na liście VIP ktoś zakreślił nazwisko pułkownika.

**Stan odbioru:** ocena wizualna 7,5/10 (Opus, arkusze `mapInspector --shots-only`,
`artifacts/maps/run15/`). Mapa jest w pulach `roomPools` obu sektorów (akceptacja użytkownika 10 XII).

## Plan

Północ = −Z (wyjście), południe = +Z (wejście). Obwiednia X −20…20, Z −26…26.

```text
Z=-26  +--------------------EXIT--------------------+
       |  WC (kafle)   |   korytarz   | MAGAZYN      |   strop 4,2 m
       |  S            |   osłony     | skrzynie   S |
Z=-16  +==przejście====+---SCENA DJ---+==przejście===+
       | BAR  |        |  konsola     |       |VIP 1 |
       |ORBITA|  kol.  |              |  kol. |------|   sala 9 m
       |lada  |     +----PARKIET LED-----+    |VIP 2 |   (podest 0,45)
       |hokery|     |  go-go  kula  go-go|    |------|
       |      |  kol.+--------------------+kol.|VIP 3 |
Z=17   +=====przejście======[PULS]=====przejście=====+
       | ławki, holo tancerki   kolejka   szatnia    |   foyer 4,2 m
Z=26   +--------------------ENTRY--------------------+
```

## Strefy i walka

| Strefa   | Obszar                   | Rola                                                                                 |
| -------- | ------------------------ | ------------------------------------------------------------------------------------ |
| Foyer    | Z 17…26                  | Start, kolejka z linami, pulpit selekcjonera, szatnia; dwa przejścia po 8 m na salę. |
| Parkiet  | X −9…9, Z −7…9, y 0,06   | Otwarta arena; osłony do pasa: dwa podesty go-go; pełne: cztery lustrzane kolumny.   |
| Scena    | X −7…7, Z −16…−11, y 1,1 | Podwyższenie z rampami z obu stron; konsola DJ-a i kolumny jako osłony.              |
| Bar      | X −20…−13, Z −9…10       | Lada wyspowa z przejściami obsługi na obu końcach; strzał wzdłuż lady.               |
| Loże     | X 13…20, podest y 0,45   | Trzy loże za szkłem `glass_clear`, rampa i drzwi do każdej; kanapa U jako osłona.    |
| Zaplecze | Z −26…−16, strop 4,2 m   | WC, magazyn ze skrzyniami, korytarz do wyjścia; 3 z 7 punktów posiłków.              |

Goście: 11 `clubDancer` (`Dance_Loop`) na parkiecie, 7 `clubPatron`
(`Idle_Talking_Loop`) przy barze, w lożach i w szatni. Zasady w `docs/systems/civilians.md`.

## Oprawa

- Parkiet: płyty LED z neonów (deterministyczny wzór, ok. 40% płyt i pierścień), dziewięć
  pulsujących świateł spod parkietu, kratownica z ruchomymi głowicami, cztery reflektory
  `searchlight`, dwa snopy `lightShaft`, kula lustrzana.
- Materiały klubu `dc_*` (`arenaMaterials.json`), modele `dc_*` z `tools/arenas/run/_run15Models.mjs`.
- Pogoda `club`: lekka fioletowa mgła i pył, tłum i niski szum basu.
- Muzyka do dostarczenia: `club`, `clubCombat` (`docs/muzyka-prompty.md`).

## Easter eggi

| Gdzie                                  | Odkrycie                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------- |
| Stolik loży VIP 2 (16,6; 0,88; −0,8)   | Trzy kreski białego proszku i czarna karta „KUROGANE · 0451”.                      |
| Pulpit selekcjonera (−4,4; 1,25; 21,5) | Lista VIP: zakreślony „płk. K. Vane”, skreślony „Bajt — wpuścić tylnymi drzwiami”. |
| Lada baru (−14,75; 1,19; 3,3)          | Serwetka „szafka 19 — nie otwieraj” (powrót numeru 19 z run11, run13, run14).      |
| Podłoga loży VIP 1                     | Zerwana opaska „PULS — STREFA 0”.                                                  |

## Potok i kontrola

1. Tekstury: źródła PNG w `tools/textures/raw/dc_*`; 7 obrazów proceduralnie
   (`python tools/textures/dcProcedural.py`), potem `python tools/textures/dc.py`.
2. Modele: `node tools/arenas/run/_run15Models.mjs` (GLB + `mapModelBounds.json`).
   Materiały modeli muszą mieć nazwy z rejestru stylu (`render/materials.ts`).
3. Mapa: `node tools/arenas/run/run15.mjs` → `src/data/rooms/run15.json`.
4. Podgląd: `?scene=room-test&room=run15&debug=1`, spacer: `?scene=map-walk&map=run15`.
5. Zrzuty: `node tools/screens/mapInspector.mjs run15 --shots-only` (serwer dev).
   `tools/screens/run15Shots.py` (kadry z `shots`) wymaga stabilnego Chromium headless;
   w tej sesji Chromium kończył się kodem 0xC0000409 także dla run14.
6. `tests/unit/run15Navigation.test.ts`: osiągalność posiłków, wyjścia, parkietu, sceny,
   baru, lóż, WC i magazynu; goście poza bryłami.

## Przebudowa z 22 XII 2026 (ma pierwszeństwo przed opisem powyżej)

Ocena przed: 7 (czarne ściany, puste loże i WC, butelki jak kredki). Ocena po: **8,9**.

- **Paleta.** Motyw `pulsClub` i materiały `dc_hall_wall`, `dc_foyer_wall`, `dc_foyer_carpet`, `dc_ceiling`, `dc_backstage_wall`: ściany są fioletowe zamiast czarnych, a sufity matowe. Hemisfera wzrosła z 1,6 do 2,5.
- **Kula lustrzana** Ø 2,6 m wisi na wciągarce nad środkiem parkietu. Na podestach go-go stoją ramy z hologramami tancerek.
- **Scena.** Łuk z czterech świecących pierścieni z korektorem i szyldem, fasetowy front konsoli, wiszące kolumny liniowe.
- **Bar Orbita.** Łukowe wnęki z butelkami o pięciu sylwetkach, lampy w kształcie planet z pierścieniami, wieże piwne i drinki na ladzie.
- **Foyer.** Tunel trzech świecących żeber prowadzi na szyld PULS (wcześniej neon był schowany w ścianie), dalej lamele „fala dźwiękowa”, lamperia i szatnia z prawdziwymi płaszczami.
- **Loże.** Żyrandole, szampan, akwarium w VIP 2, rośliny i obrazy.
- **Zaplecze.** Kabiny i umywalki w WC, skrzynie transportowe, szafki, regały i kanał wentylacyjny.

Modele: `node tools/arenas/run/_run15SetModels.mjs [model…]`.

### Mechanizmy

| Id            | Wyzwalacz                                          | Skutek                                                                                               |
| ------------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `mirror-ball` | dźwignie na kolumnach (10,2; 6,5) i (−10,2; −4,5)  | kula spada na środek parkietu, miażdży wrogów i zostaje jako pełna osłona                            |
| `co2-jets`    | przyciski na kolumnach (−10,8; 7,1) i (10,8; −5,1) | przez 5 s zimna mgła CO2 na północnym i południowym pasie parkietu rani i spowalnia; odnowienie 14 s |

Punkt A przesunięto na (0; −4,5), bo kula ląduje na (0; 1).

### Słabe miejsca

Brzegi sali doświetlają od 23 XII cztery światła, każde tylko w swojej połowie; pas przy scenie pozostaje najciemniejszy. Nad lampami foyer widać jasny krąg na suficie.

### Dogrywka 2 (23 XII 2026)

Loża VIP 2 ma prywatny bar naprzeciw akwarium, wszystkie loże mosiężną oprawę pikowanej ściany i stolik koktajlowy. Talerz lampy w loży jest grafitowy (mosiądz pod fioletowym światłem wyglądał na różowy). Magazyn to zaplecze baru i sprzętu: regał z alkoholem, kartony, lodówka, narzędzia, zapasowa kolumna.
