# Klaser legend

Rzadka karta „Fragment legendy” w wyborze nagrody po runie otwiera Klaser: księgę, w której legendarna broń to splash art pocięty na 16 fragmentów (puzzle 4×4). Komplet 16/16 odblokowuje broń.

Arsenał warsztatu pokazuje dostępne legendy od początku. Kłódka na kafelku oznacza blokadę. Kafelek i karta podają liczbę brakujących fragmentów. Legend nie można kupić za dane. Po zebraniu kompletu można je wyposażyć. Legendy oznaczone „Wkrótce” pozostają tylko w Klaserze.

## Dane i meta (zapis v10)

- `src/data/legendaries/<id>.json` (schemat `src/progression/legendarySchema.ts`): `id`, `name`, `kind` (`rifle`/`blade`/`gadget`), `unlock` (`weapon:<id>` / `blade:<id>`), `fragments: 16`, `grid: [4, 4]`, `splash` (`assets/legendary/<id>.webp`), `pieceSeed` (kształt wypustek), `blurb` (PL; EN w `src/data/i18n/en/legendaries/`), `extraUnlocks` (np. `skin:legenda-halny`), `available` (domyślnie true).
- Dostępne legendy to **Halny** (karabin), **Grawiton** (gadżet) i **Cisza** (ostrze). Każda ma 16 fragmentów. Warsztat pokazuje efekty legend na kartach Arsenału i w zakładce Klaser.
- `MetaState.legendFragments: Record<legendId, number[]>` (indeksy 0–15) i `legendPity`. Migracja meta v9→v10 dopisuje `{}` i `0`; uszkodzone pola schemat zamienia na domyślne bez utraty reszty meta.
- Karta `{ kind: 'legendFragment', legendId, index }`. `rollRunRewardCards` (stan `legend: { fragments, pity, force? }`): szansa `legendChance` 0,04 na wybór zamienia jedną z trzech kart w fragment losowej brakującej pozycji legend dostępnych; litość — przy `pity ≥ legendPityRuns` (20) fragment jest pewny. Liczby w `src/data/meta/runRewards.json`. Osobny `Rng` (`fork('legendFragment')`) nie zmienia pozostałych kart. Komplet wszystkich dostępnych legend = karta nie wypada.
- `claimRunRewardCard`: fragment zeruje `legendPity`, każda inna karta zwiększa. Komplet legendy dodaje `unlock` i `extraUnlocks`, ustawia skin legendy i emituje `legend_completed { legendId, unlock }`.
- Debug: `reward legendary`, `legend give <id> <n>`, `legend reset`, `klaser [id]`.

## Wymiana fragmentów

Otwórz stronę legendy, którą chcesz uzupełnić. Wybierz inną nieukończoną legendę z co najmniej jednym fragmentem i potwierdź wymianę za 100 NOX (pole `legendExchangeCost` w danych nagród). Anulowanie i nieudany zapis nie kosztują nic. Pełne zestawy są chronione.

Klaser oddaje ostatnio dodany fragment źródłowy i wypełnia pierwsze wolne miejsce w celu, pomijając indeks czekający na karcie nagrody. Wymiana zachowuje sumę fragmentów i licznik litości. Kolejne losowanie buduje pulę z aktualnego zapisu, więc oddany indeks może ponownie wypaść. Zapełnienie ostatniego miejsca odblokowuje broń tak jak karta.

## Ekran (`src/ui/klaser/`)

`openKlaser({ state, focus?: { legendId, newIndex? } })` — `<dialog>` (Esc, focus trap, pad przez wspólną nawigację, przycisk `data-pad-back`). Fazy `data-phase`: `closed` → `opening` (≈1,4 s: najazd, obrót okładki wokół grzbietu, przewijane kartki) → `open` → `inserting` (lot nowego fragmentu) → `completing` / `complete` (pas światła, pieczęć „ODBLOKOWANO”, przycisk „Do arsenału”). Brakujący fragment to sam kontur (bez obrazu), zebrany — obraz z `saturate(.85) brightness(.9)`. Strony legend: ←/→, Esc zamyka. Redukcja ruchu (ustawienie `reduceMotion` albo `prefers-reduced-motion`): bez obrotów i lotów, przenikanie 0,2 s. Geometria puzzli: `puzzle.ts` (czysta, deterministyczna z `pieceSeed`, krawędzie komplementarne). Dźwięki: `bookOpen`, `pageFlip`, `fragmentClick` w `uiSounds`. Wejścia: karta fragmentu po odebraniu oraz zakładka „Klaser” w warsztacie i księga na stole w sali baru kryjówki (rekwizyt `klaser_table`, E; wygląd: ciemna okładka z bursztynowym rombem i okręgiem, poświata i puls, patrz `hub.md`).

## Legendarne bronie

- **Halny** (`source: "legendary"`, `rifle`): `pierceCount` 99, `pierceFalloff` 0, `piercesBlockers` (przechodzi cienkie osłony `BulletBlocker`, ściany świata zatrzymują), `noOverheat` (ciepło nie rośnie), `recoil.adsScale` 0,04, `headKillBeam` (zabójstwo w głowę → natychmiastowe wiązki do głów 3 najbliższych wrogów w 25 m z widocznością, zdarzenie `head_beam`). Model `rifle`, skin `legenda-halny`.
- **Grawiton** (`lob` z blokiem `singularity`, kategoria `gadget`): kula `timed` zatrzymuje się, 4 s wciąga wrogów w 12 m (odrzut ku środkowi przez `DamageInfo.knockback`, 10 razy na s) i zadaje 22 obr./s, na końcu wybucha (9 m, 220). Jeden ładunek na mapę (nowy `Weapon`/`reset`); w misjach fabularnych (`MissionRoom`) wraca po `chargeCooldownS` = 90 s. Zdarzenia `singularity_opened`/`singularity_closed`. Logika: `src/combat/weapons/singularity.ts`; obraz: `LegendaryFxRenderer` (`tuning.legendary`).
