# System interfejsu („Neon Noir console”)

Etap U1. Projekt i decyzje: `briefs/ui.md` (wizja), `docs/adr/0006-neon-noir.md` (kolory zarezerwowane).

## Tokeny

Jedyny zestaw: `src/ui/theme/tokens.css` (importowany z `styles.css`). Grupy: kolory (`--c-*`), typografia (`--font-*`, `--fs-12…64`), odstępy (`--sp-*`), ruch (`--t-*`, `--slide`), cięcie rogu (`--cut`), skala z-index (`--z-*`).

- Akcent UI = bursztyn (`--c-accent`). Cyan (`--c-player`) tylko dla gracza, czerwień (`--c-enemy`) tylko wrogowie, magenta (`--c-resonance`) tylko Rezonans. Sukces: `--c-success`. „Porażka” i błędy: ciepła biel + bursztyn.
- Fonty lokalnie z `@fontsource` (OFL): Chakra Petch 500/600/700 (nagłówki), Inter 400/500/600 (tekst).
- Aliasy `--ui-*` i `--tp-*` oraz Rajdhani w tokens.css zostały usunięte w U3 (zostaje tylko `--ui-scale`); lokalne `--hud-*` żyją wyłącznie w HUD walki (`.hud` w hud.css). Dodane w U3: `--c-warm` (ciepła biel), `--c-violet`, `--c-rarity-*` (rzadkość: znak + kolor), `--c-enemy-text`/`--c-enemy-line` (czerwień tylko wrogowie), `--c-success-line`. `--font-hud` (Rajdhani, krój HUD walki) jest w `modeHud.css`.
- Skala z-index (jedyna): `--z-hud-aux 12 < --z-panel 90 < --z-meta-bar 92 < --z-map 95 < --z-hud 100 < --z-hud-panel 101 < --z-hud-top 102 < --z-screen 104 < --z-toast 105 < --z-overlay 110 < --z-run-screen 120 < --z-menu-layer 130 < --z-blocking 900 < --z-debug 1000 < --z-boot 1100`. Pasek meta kryjówki leży pod nakładkami stacji.

## Język wizualny okienek

Wspólny z szyldami kryjówki i HUD: granatowe płytki w konturze tuszu, dwa tony cieniowania, skośne tabliczki. Nowy ekran bierze te klocki z `theme/`,
nie rysuje własnych.

| Element    | Skąd                                                               | Użycie                                                                            |
| ---------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| kontur     | `--outline` (0,14 rem `--ink`)                                     | każda płytka, wiersz, przycisk; kolor stanu przez `border-color` i `--edge`       |
| ścięty róg | `--cut-shape`, skos dorysowany tłem `--corners` w kolorze `--edge` | przyciski, karty; bez `--corners` obwódka znika na rogu                           |
| dwa tony   | `--tone` (skośny refleks), `--tone-button`, `--tone-primary`       | karty; przyciski                                                                  |
| tło ekranu | `--screen-bg` (granat, skośna płaszczyzna, raster `--dots`)        | `.ui-screen`, ekrany runu, wybór zestawu i nagrody; bez `backdrop-filter`         |
| tabliczka  | `.ui-title` (ciepła biel, `--slant`), `.ui-plate`                  | tytuł ekranu, numery slotów                                                       |
| blokada    | `.ui-lock`, maska `--i-lock`                                       | kłódka i brakujący warunek pełnym kontrastem; przyciemniony jest obraz, nie tekst |

- Bez wersalików i rozstrzelenia liter; hierarchię robi rozmiar i grubość Chakra Petch. Bursztyn oznacza wybór, cenę i główną akcję, nagłówki są w ciepłej bieli.
- Hover i fokus: bursztynowa obwódka i jaśniejsze tło; nie ma paska z lewej strony.
- Obrazy misji i trybów: `src/data/ui/missionArt.json` (id → plik z `public/assets/splash/`), `missionArtImage` ładuje je leniwie. Nowa misja = nowy wpis
  (`missionArt.test.ts` pilnuje, że każda misja ma własny obraz).
- Miniatury broni, ostrzy i dodatków: `itemImage(rodzaj, id)`; nowy przedmiot = `node tools/ui/weaponThumbs.mjs` (`itemImage.test.ts`).

## Skala interfejsu

`html { font-size: calc(clamp(13px, 1.48vh, 24px) * var(--ui-scale)) }`; wszystkie nowe wymiary w `rem`. Ustawienie „Skala interfejsu” (80–140%, krok 10%) trafia do `Settings.uiScale`, `applyUiSettings` (`theme/applySettings.ts`) ustawia `--ui-scale`, `data-reduce-motion` i `data-fx` na `<html>`. Ekrany kryjówki (U2) i runu (U3) są w rem; w px zostają HUD walki i HUD trybów (jak HUD walki, `--font-hud`, min. 14 px). Uwaga: przy 768 px wysokości rem = 13 px (minimum), więc tekst 14 px ma ok. 11,4 px; pomaga skala 110%+.

## Komponenty (`src/ui/theme/components.css` + `src/ui/components/*.ts`)

`uiButton` (primary/secondary/ghost/quiet/destructive bez czerwieni), `createTabs` (strzałki, Home/End, `cycle` dla LB/RB i Q/E), `uiRow` (wiersz listy), `createSlider` (natywny range), `createToggle` (`role=switch`), `createSelect` (własna lista, `inert` na resztę okna), `createStepper` (◀ wartość ▶, `data-pad-adjust`), `uiBadge`, `createProgress`, `uiConfirm` (modal: `aria-modal`, pułapka fokusu `trapFocus`), `createScreen` (nagłówek: ścieżka + tytuł, treść, pasek akcji), `createActionBar`. Klasy: `ui-panel` (ścięty róg, obwódka 1px), `ui-scroll` (własny pasek przewijania; przewijają się tylko listy), `ui-interactive` (hover = fokus: bursztynowa obwódka, jaśniejsze tło, pasek 3px; `:active` skala 0.98).

Kontrolki dla pada: PadNavigation wysyła strzałki lewo/prawo na elementy z `data-pad-adjust`; LB/RB (przyciski 4/5) i Y (3) obsługuje ekran przez `PAD_MENU_INPUT`.

## Pasek akcji

`createActionBar([{ keys: '{confirm}', label, onClick?, end?, decorative? }])`; glify z `inputGlyphs` (`{confirm}`, `{back}`, `{navigate}`, `{tabs}` = Q/E albo LB/RB, `{reset}` = R albo Y) zmieniają się z `input:deviceChanged`. Element z `onClick` jest przyciskiem; `decorative` ukrywa duplikat przed czytnikami.

## Menedżer warstw

`src/ui/layers.ts` (`uiLayers`): `push(root, close, opener)` zwraca funkcję zdejmującą; Esc (B na padzie wysyła Esc) zamyka górną warstwę-panel, a fokus wraca na `opener`. Okna `dialog` zamykają się natywnie (`cancel`), ale też się rejestrują (stos, fokus).

## Dźwięki UI

`src/audio/uiSounds.ts`: proceduralne WebAudio (hover, confirm, back, tab, error, purchase), własny kontekst odblokowywany pierwszą interakcją (`attachUnlock`). Głośność = `masterVolume × uiVolume`. Komponenty wołają `bindUiFeedback`.

## Ustawienia

Nowe klucze `Settings`: `uiScale` (0.8–1.4), `uiVolume` (0–1, domyślnie 0.7), `reduceMotion`, `minimap` (`enabled`, `size`: `small`/`medium`/`large`, `rotate`; opis w `hud.md`). Stare zapisy wczytują się z wartościami domyślnymi (test `uiSystem.test.ts`). Ekran: zakładki Rozgrywka, Grafika, Dźwięk, Sterowanie: klawiatura, Sterowanie: pad, Dostępność; „Przywróć domyślne” (R / Y) resetuje bieżącą zakładkę po potwierdzeniu modalem.

## Ekrany U1

Menu główne (kolumna z lewej na splashartcie; główna akcja Kontynuuj run / Kryjówka; podmenu Tryby; Samouczek mniejszy), ustawienia, pauza, ekran startowy (pasek postępu z etapów `main.ts`), toast naszywek, „Zgłoś problem”/„Sterowanie i zapis”. Zrzuty kontrolne: `briefs/ui-shots-u1/`.

## Kryjówka (U2)

Zrzuty kontrolne: `briefs/ui-shots-u2/` (1920×1080 i 1366×768, skrypt `shots.mjs`).

- **Nagłówek meta** (`src/ui/hub/metaBar.ts`): pełnej szerokości pasek pod górną krawędzią (poziom i XP po lewej, NOX i wolne punkty po prawej, objaśnienia w dymkach). Dodaje klasę `has-meta-bar` na `<html>`, która ustawia `--meta-bar-h`; ekrany stacji (`.hub-screen`), plan stacji i przewodnik zaczynają się pod nim, więc nic się nie nakłada. Pasek leży w skali z-index poniżej ekranów, ale nie jest przez nie zasłaniany (ekran stacji ma `top: var(--meta-bar-h)`).
- **Ekran stacji** (`hubScreens.ts`): `createScreen` (ścieżka „Kryjówka Iskry”, tytuł stacji, treść, pasek akcji). Panel stacji (`HubPanel`) może podać `actions` (podpowiedzi paska, przed przyciskiem „Zamknij”) i `cycleTab(±1)`; ekran woła `cycleTab` na Q/E i LB/RB. Esc i B zamykają przez `uiLayers` (fokus wraca na element otwierający). Poligon to siatka kart z obrazami (`.hub-mode`); stacja bez panelu to lista trybów z opisami.
- **Warsztat** (`workshopPanel.ts`): karty towaru z miniaturą (`.workshop__tile`) i cztery sloty z miniaturami; trzy kolumny — kategorie (pionowe `createTabs`: Bronie, Dodatki, Wyposażenie, Odblokowania, Wydobycie tylko przy ofertach), lista, podgląd 3D z kartą (statystyki przed/po: ▲ zieleń = lepiej, ▼ bursztyn = gorzej, ◆ = zmiana neutralna; znak i tekst, nie sam kolor). **Zakup zawsze przez modal** (`uiConfirm` z ceną i stanem po zakupie), dźwięk `purchase` po sukcesie, `error` przy braku środków (przyciski zablokowane mają `aria-disabled`, klik tłumaczy powód w linii statusu). Główny przycisk karty jest przyklejony do dołu kolumny. Selektory testów: `data-action="tab"`, `data-key="row:<id>"`, `data-card`, `[data-action="card"]`, `data-pane`.
- **Tablica misji** (`missionsPanel.ts`) jest karuzelą z jedną pełną kartą i dwoma przyciskami z podglądem sąsiednich ilustracji. Pasek nad kartą prowadzi do fabuły, runu, trybów i ewentualnego zapisu. Pod kartą widać licznik ukończonych misji fabularnych, numerowane znaczniki oraz przyjęte zlecenia. Bieżący znacznik ma `aria-pressed`, a zmiany tytułu i stanu ogłasza `aria-live="polite"`. Blokadę wskazują kłódka, wygaszona ilustracja i tekst z tytułami brakujących misji. Szczegóły mogą przewijać się pionowo niezależnie od stopki z przyciskiem startu.
  - Karty zmieniają się cyklicznie po kliknięciu podglądu, strzałkami lewo/prawo, A/D, Q/E, na padzie LB/RB i kierunkami na elementach `data-pad-adjust`, kółkiem nad kartą lub poziomym przeciągnięciem palca. Pionowy ruch w przewijanych szczegółach przewija tekst. Progi gestu i kółka ustala `tuning.ui.missionBoard`. Klawisze w polu seeda i na odprawie nie przełączają kart. Ustawienie gry i `prefers-reduced-motion` wyłączają animację.
  - Przy wysokości do 540 px przycisk z nazwą i numerem zagrożenia rozwija poziomy i modyfikatory w miejscu opisu. Ponowne naciśnięcie lub zmiana karty przywraca opis.
  - Weryfikacja w `?scene=hub&debug=1` po komendzie `hub open missions`. Test karuzeli w `hub.spec.ts` zapisuje obrazy 1920×1080, 1366×768, 2520×1080 i 844×390.
- **Terminal talentów** (`talentsPanel.ts`): zakładki Rezonant, Strzelec, Walka wręcz i Naszywki; w każdej trzy ścieżki po pięć perków z obrazkami i łącznikami, obok panel szczegółów z zakupem. Stany i obsługa: `docs/systems/hub.md`.
- **Dialogi**: ramka rozmowy NPC (`hubDialog`: imię w bursztynie, rola, kwestia) i odprawa misji (`mission-dialogue*`: pasek w kolorze mówiącego, „Dalej” z glifem) na tokenach; wyborów w dialogach nie ma w danych, więc nie ma listy wyborów.
- **Pozostałe okna**: plan stacji (`hubMap.css`), przewodnik (`hubGuide.css`), podpowiedź interakcji i okienko rozmowy (`hubScreens.css`), szmer NPC (`hubChatter.css`) — wyłącznie tokeny `--c-*` i kroje z tokenów.
- **Implanty** są elementem runu (ekwipunek runu, nagrody, sklep w runie), opisane w sekcji U3; w kryjówce nie ma osobnego ekranu implantów.

Drobne poprawki U1 w tym etapie: minimalny rozmiar rem 13 px (zamiast 12), pauza pyta modalem o „Wróć do kryjówki” i „Menu główne” (Esc/B anuluje), naprawiony hover/fokus głównego przycisku (`ui-button--primary`), `createTabs({ vertical: true })`, `ActionBarItem.id`, klasa `.ui-sr`.

## Run i tryby (U3)

Po wyczyszczeniu mapy pod celownikiem pojawia się „[E] Dalej”. Po finale
towarzyszy mu zielony napis „Zwycięstwo”. Po śmierci wygaszenie odsłania
„Nie żyjesz” i przyczynę z `defeatMessage`. Podpowiedź w `endPrompt.ts`
korzysta z `setInputHint` i bieżącego przypisania `power2` na klawiaturze lub padzie.
Na telefonie ma własny obszar dotykowy `data-touch-action`. W czasie blokady
lub lokalnej interakcji podpowiedź znika. Teksty pochodzą ze słowników
`hud`, `defeat` i `run` w obu językach.

Zrzuty kontrolne: `briefs/ui-shots-u3/` (1920×1080 i 1366×768, skrypt `shots.mjs`).

- **Panel ekranów runu** (`runPanel.ts`): `run-screen__panel` to ramka `ui-panel` (ścięty róg) z przewijaną treścią `run-screen__scroll ui-scroll`; przewija się tylko treść. Nagłówek `run-screen__head`: ścieżka (`ui-kicker`, teksty w `run.pl.json` → `kickers`), tytuł (`ui-title`) i odczyt Zdrowie (cyan = gracz) / Kredyty (bursztyn). Przyciski to `ui-button ui-interactive`, karty ofert `run-screen__card ui-interactive` (hover = fokus: bursztynowa obwódka, jaśniejsze tło, pasek z lewej); kolor rzadkości to pasek u góry karty plus znacznik z kształtem (kółko, kwadrat, romb, gwiazdka) i nazwa rzadkości. Klawisze 1/2/3 mają plakietki, pod kartami jest pasek podpowiedzi (`createActionBar`, tylko do odczytu, glify zależne od urządzenia).
- **Wybór zestawu** (`buildSelect.ts`, `buildSelect.css`): panel `ui-panel`, rząd wariantu ostrza, trzy karty ścieżek (znacznik koloru ścieżki: Ostrze błękit informacyjny, Moc magenta = Rezonans, Strzelec bursztyn, hybrydy fiolet; fokus zawsze bursztynowy) i rząd hybryd; mieści się w 1366×768 bez przewijania. Klik w kartę nadal startuje od razu (bez osobnego przycisku „Start”: brief tego nie zmienia).
- **Mapa sektora** (`mapScreen.ts/css`): bursztyn = dostępne węzły i wybór, cyan = pozycja i ślad gracza, czerwień tylko elita i boss (zagrożenie), zieleń odpoczynek, fiolet zagadka; etykiety min. 14 px (rem), graf w `clamp` zależnym od wysokości okna.
- **Nagroda, sklep, odpoczynek**: trzy karty w rzędzie. **Sklep w runie** zawsze pyta modalem (`uiConfirm`: nazwa, cena, stan Kredytów po zakupie), dźwięk `purchase` po potwierdzeniu; za mało Kredytów = karta zablokowana (`disabled`, „— za mało” bez czerwieni). Moduł za elitę wybiera się własną listą `ui-select` (pod kartami, żeby pierwszy przycisk ekranu pozostał pierwszą ofertą); klawisze 1/2/3/Enter są ignorowane, gdy fokus jest w oknie potwierdzenia lub na liście.
- **Podsumowanie runu**: dwie kolumny — po lewej wynik, statystyki, seed, implanty, obrażenia; po prawej nagrody meta i naszywki; akcje pod spodem. **Zwycięstwo** zielone (znak ◆), **porażka** w ciepłej bieli ze znakiem ✕ w bursztynie (bez czerwieni); to samo dotyczy ekranu śmierci areny (`.hud__death`, przyciski bursztynowe zamiast magenty).
- **Ekwipunek runu (Tab)** (`runInventory.ts`): trzy kolumny — implanty | synergie i moce | broń, moduły i założone przedmioty; każda kolumna przewija się osobno (`ui-scroll`, `tabindex=0`, `role=region`). Fokus startuje na „Wróć do gry”; strzałki lewo/prawo (i D-pad) przechodzą kolumny i przycisk; Tab, Esc, klawisz otwierający i B zamykają.
- **Endless i wyzwania**: `endlessScreens.ts` (wybór implantu i podsumowanie strefy) używa panelu runu; historia wyzwania (`challengeHistory.ts`, `createScreen`) to ekran z regułami i startem po lewej oraz listą wyników po prawej (plakietka: zwycięstwo zielone, porażka neutralna); Esc i B wracają do menu.
- **HUD trybów i misji** (`modeHud.css` + `assaultUi`, `heistUi`, `conquestUi`, `prototypeHud`, `puzzleHud`, `missionUi`, `squadHud`): krój i cień tekstu jak HUD walki (`--font-hud`, min. 14 px, bez monospace), powierzchnia `--hud-surface`, kolory z tokenów (bursztyn = cel i akcent, czerwień tylko wrogie strefy i rezerwa wroga, cyan tylko gracz). Rozgrywkowy HUD walki (zdrowie, energia, celownik) bez zmian poza ekranem śmierci.
- **Tekst HUD-u co klatkę** wpisuj przez `setText` z `src/ui/domText.ts`. Ponowne przypisanie tego samego `textContent` tworzy nowy węzeł i unieważnia style oraz układ całej strony (ok. 5 ms na klatkę). Pilnuje tego `hudTextWrites.test.ts`.
- **Moduły w warsztacie** (zakładka Wyposażenie): pola slotów to `ui-select` (`createSelect`, `data-pad-adjust`, wybór z pada); selektory testów: `button[data-weapon][data-slot]` (atrybut `data-value` = wybrany moduł) i `.ui-select__option[data-value]`.
- Nawigacja: pad i klawiatura po nowych ekranach są pokryte testami jsdom (`tests/unit/runUiU3.test.ts`: karty nagrody D-pad/A, modal sklepu, kolumny ekwipunku, historia wyzwań, B/Esc).
- Poza zakresem U3 (otwarte): lista scen debug (`?scenes=1`, czerwone linki), samouczek (`tutorialPanel`), toasty/dialogi poza wymienionymi.
