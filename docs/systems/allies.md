# Sojusznicy

Dron kupowany w warsztacie ma osobny [opis ról, wyposażenia i naprawy](allyDrone.md).

Sojuszniczy NPC z własną inteligencją: idą za graczem, walczą z wrogami, ściągają na siebie ogień,
padają i dają się podnieść. Pierwsze użycie to misje liniowe (autor dodaje sojusznika w danych
poziomu); drużyna w runie, trybach i na arenie opisana niżej („Drużyna w innych trybach”).

Kontrakt: `docs/api.md`, sekcja „Sojusznicy”. Kod: `src/allies/` (symulacja), `src/render/allyView.ts`,
`src/ui/squadHud.ts`, integracja w `src/scenes/roomScene.ts`.

## Jak sprawdzić w 30 sekund

`?scene=ally-test&debug=1` — plac `combatYard`, Nadia i Szron, fale wrogów w pętli
(`src/data/scenes/allyTest.json`; `room=<id>` podmienia pokój).

1. Stań i patrz: po 3 s rusza fala, sojusznicy strzelają, przy portretach pojawiają się kwestie.
2. Przejdź na drugi koniec placu — drużyna idzie za tobą; wejdź w sojusznika — schodzi w bok.
3. Wyceluj we wroga i naciśnij `T`. Sprawdź romb nad celem i skupiony ogień. Po zabiciu celu romb znika.
4. Wyceluj w podłogę kilka metrów dalej i naciśnij `T`. Drużyna zajmuje miejsca wokół cyanowego pierścienia.
5. Spójrz w niebo. Z punktu pierwsze `T` przywołuje drużynę, kolejne włącza osłonę, następne przywraca zwykły szyk. Przed każdym naciśnięciem sprawdź podpowiedź HUD.
6. `ally down nadia` — Nadia leży, bursztynowy pierścień. Podejdź, przytrzymaj `E` przez 2 s.

| Komenda                         | Efekt                                                  |
| ------------------------------- | ------------------------------------------------------ |
| `ally spawn <id>`               | dodaje sojusznika przy graczu (działa w każdym pokoju) |
| `ally down <id>`                | powala sojusznika                                      |
| `ally revive <id>`              | podnosi powalonego bez czekania                        |
| `ally hold`, `ally follow`      | rozkaz drużyny                                         |
| `ally focus <enemyId\|nearest>` | skupienie ognia na wskazanym albo najbliższym wrogu    |
| `ally move <x> <z>`             | marsz na osiągalny punkt i utrzymanie szyku            |
| `ally cover`                    | ciasny szyk osłaniający gracza                         |
| `ally status`                   | JSON ze stanem drużyny                                 |
| `ally waves <on\|off>`          | tylko `ally-test`: zatrzymuje albo wznawia fale        |

Zapytania debug: `query('allies')` (migawki), `query('allyKills')`, `query('squadOrder')`.

## Dane — `src/data/allies/*.json`

Schemat `src/allies/allySchema.ts` (`allySchema`, ścisły). Nowy sojusznik = nowy plik.

| Pole                              | Znaczenie                                                                                                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`, `name`, `role`              | rola: `rifleman` albo `support` (opis postaci; zachowanie wynika z liczb)                                                                                                            |
| `hp`, `moveSpeed`                 | bazy statystyk `maxHealth` i `moveSpeed` (`Stats`)                                                                                                                                   |
| `weapon`                          | profil strzału jak u Strzelca: `model`, `damage`, `projectileSpeed`, `burstCount`, `burstIntervalS`, `cooldownS`, `pellets`, `pelletSpreadDeg`, `burstsPerReload`, `reloadS`, `tags` |
| `accuracy`                        | 0–1; rozrzut = `(1 − accuracy) × tuning.allies.maxSpreadDeg`                                                                                                                         |
| `followDistanceM`, `engageRangeM` | odstęp w szyku i zasięg podejmowania walki                                                                                                                                           |
| `reviveS`                         | ile gracz trzyma klawisz, żeby podnieść                                                                                                                                              |
| `look`                            | strój z części `npc_civilian.glb` i kolory (bez czerwieni, cyanu, magenty)                                                                                                           |
| `barks`                           | kwestie po polsku: `contact`, `reload`, `downed`, `revived`, `objective` oraz po dwa warianty `orderFocus`, `orderMove`, `orderFollow`, `orderCover`                                 |

Sojusznik, którego `id` ma głowę w `npc_mapy.glb` (`nadia`, `szron`), nosi ją zamiast głowy manekina i mruga
z bliska. Detale kurtki zakłada przy podstawowym kroju, a elementy sylwetki (chusta, naramiennik, płaszcz) tylko
w domyślnym stroju, bo stroje kosmetyczne mają własny krój. `look.physique` zmienia proporcje ciała.

Na start: `nadia` (zwiadowczyni, karabin, szybka, celna) i `szron` (ciężki, rozpraszacz, wolniejszy,
więcej zdrowia). Wspólne liczby zachowania (smycz, osłony, czasy, ustępowanie) są w
`tuning.allies` i widać je w panelu lil-gui.

## Maszyna stanów — `src/allies/ally.ts`

```
follow | hold  ──wróg widoczny w zasięgu──▶  engage  ──po serii──▶  reposition ──▶ engage
   ▲                                            │  └─mało zdrowia──▶ takeCover ──▶ engage / follow
   └──────────── brak celu / smycz ◀────────────┘
dowolny stan ──zdrowie 0──▶ downed ⇄ reviving ──reviveS──▶ follow | hold
```

- **follow** — miejsce w szyku za plecami gracza (`slotSpreadDeg` na boki). Rusza po oddaleniu
  o `followDistanceM + followSlackM`, powyżej `catchUpDistanceM` biegnie, powyżej
  `teleportDistanceM` (albo po utknięciu) dołącza skokiem za plecy gracza.
- **hold** — rozkaz gracza: zostaje w punkcie, walczy z miejsca, po walce wraca na punkt.
- **engage** — cel wybiera `selectAllyTarget`: najbliższy widoczny wróg w `engageRangeM`,
  z preferencją wroga, który ranił gracza w ostatnich `threatMemoryS`. Fazy: celowanie (`aimS`),
  seria, przerwa; co `burstsPerReload` serii przeładowanie. Każdy strzał wymaga czystej linii
  od wylotu do celu (raycast w geometrię świata) — sojusznik nie strzela przez ściany.
- **reposition** — po serii, z szansą `repositionChance`: krok w bok o `repositionM`.
- **takeCover** — poniżej `coverHpFraction` zdrowia szuka punktu, którego cel nie widzi
  (pierścienie `coverRadiusM`), czeka `coverHoldS` i odzyskuje `coverRegenPerS`.
- **downed / reviving** — zdrowie 0. Gracz w `reviveRadiusM` trzyma klawisz interakcji przez
  `reviveS`; puszczenie cofa postęp. Po podniesieniu `reviveHpFraction` zdrowia i `reviveInvulnS`
  nietykalności. Bez pomocy przez `downedTimeoutS` sojusznik znika z pola walki (`ally_evacuated`)
  i wraca przy checkpoincie albo po fali. Nie ginie na stałe.
- W rozkazie „za mną” sojusznik dalej niż `leashM` od gracza zrywa walkę i dogania go.

Ruch: `ArenaNavigation.next`, gdy scena ma siatkę (tryby aren; dla zwykłych pokoi i poziomów
`RoomScene` buduje siatkę podłogi na wysokości startu), w pozostałych miejscach prosto do celu.
Każdy krok sprawdzają dwa promienie (klatka, próg) i podłoże pod stopami, przy przeszkodzie
sojusznik próbuje odchyleń 45° i 90°. Sojusznik nie ma bryły blokującej: gracz i wrogowie przez
niego przechodzą, a gdy gracz podejdzie bliżej niż `yieldRadiusM`, sojusznik schodzi w bok.

Logika jest czysta (bez Three.js, DOM i Rapiera): świat dostaje przez `AllyEnvironment`,
losowość z `Rng` (`ctx.rng.fork('ally:<id>')`), stan to liczby i wektory.

## Drużyna i model obrażeń — `src/allies/squad.ts`

`AllySquad` tworzy sojuszników i spina ich ze sceną:

- encja `ally:<id>` w drużynie `neutral`, `Health` i `Stats` w `DamageSystem` — powalenie nie emituje
  `player_died` ani `enemy_killed`;
- hurtbox: sensor w grupie `Player` z filtrem `EnemyProjectile | Enemy` — trafiają go pociski
  i ciosy wrogów; pociski gracza, ostrze i kontrolery postaci go nie widzą;
- obrona (`guard`): źródła z drużyny gracza i inni sojusznicy zadają 0 (wybuchy, moce obszarowe);
- strzały: `ProjectileSystem.spawn` z `team: 'player'` i `owner` = encja sojusznika; zabójstwo
  trafia do `enemy_killed.killer` i licznika `kills` sojusznika, nie gracza.

## Wrogowie widzą sojuszników

`selectHostileTarget` (`src/allies/targeting.ts`) wybiera cel wroga spośród gracza i stojących
sojuszników: najmniejsza odległość ważona — gracz ×1, sojusznik × `enemyAllyBias` (1,25), bieżący
cel × `enemyStickyBias` (0,8). Przy podobnej odległości wygrywa gracz, wyraźnie bliższy sojusznik
ściąga ogień, a histereza chroni przed skakaniem między celami. Powalony nie jest celem.

`RoomScene` podaje to przez `EnemyDependencies.getTargetFor`; `EnemyManager` daje wtedy każdemu
wrogowi własne `getTarget`, więc kod archetypów się nie zmienił. Bez sojuszników wynik jest ten sam
co dawniej (gracz). Dyrektor wrogów nadal ustawia sloty wokół gracza (`getTarget` bez argumentu).

## Komendy gracza

- `T` lub przytrzymanie krzyżaka w dół (`squadCommand`) wybiera rozkaz według pierwszego trafienia promienia kamery. HUD pokazuje bieżący rozkaz i działanie przycisku.
- Wróg do 60 m: `focus`. Sojusznicy widzą wskazany cel do 1,5 × normalnego zasięgu, inaczej próbują podejść w granicach smyczy. Po 12 s albo utracie celu wracają do poprzedniego punktu lub do gracza.
- Osiągalna podłoga do 30 m: `move`. Sojusznicy zajmują osobne miejsca wokół punktu według kąta szyku, strzelają z miejsca i wracają po przemieszczeniu.
- Pozostałe trafienia: z `follow` przejście do `cover`, z każdego innego rozkazu do `follow`. Osłona skraca odstęp do 1,6 m, zwiększa preferencję przeciwników celujących w gracza lub ostatnio go raniących i podnosi próg szukania osłony. Wartości ustawia `tuning.allies`.
- Podnoszenie: klawisz interakcji, czyli akcja `power2` (`E`) — jak w kryjówce. Gdy powalony jest
  w zasięgu, `RoomScene` odbiera ten klawisz mocom na czas podnoszenia.

## Render i HUD

`AllyView`: postać z `npc_civilian.glb` w stroju z danych, klipy `Idle_Loop` / `Walk_Loop` /
`Jog_Fwd_Loop` (`npc_anims.glb`) oraz `Pistol_Aim_Neutral` i `Pistol_Idle_Loop` ze Strzelca (ten sam
szkielet), broń z `weapon.model` w dłoni, błysk wylotu. Nad głową mały cyanowy znacznik drużyny;
pasek zdrowia tylko gdy ranny. Powalony leży, ma bursztynowy pierścień i pulsujący znacznik,
podnoszony klęka. Pozycja i obrót są interpolowane w `render(alpha)`.
Usunięcie widoku sojusznika zwalnia tekstury kości jego szkieletu i geometrie broni wczytanej dla tej postaci.

Materiały stroju ściskają sumę świateł do `tuning.allies.clothMaxLight` (`softenLight`). Bez tego kilka mocnych lamp misji zamieniało jasną kurtkę Nadii w płaską białą sylwetkę.

Cyanowe klamry `focus` tworzą kwadrat 0,9 m wokół środka hurtboxa, zwrócony do kamery, i pulsują
skalą ±8%. `move` oznacza punkt dziesięcioma segmentami pierścienia i kropką 0,03 m nad podłogą.
Przez pierwsze 0,4 s promień rośnie z 0,6 do 1,4 m. Znacznik znika po zmianie rozkazu. Przy
ograniczonym ruchu znaczniki od razu przyjmują docelową skalę.

`SquadHud` (lewa krawędź): nad kafelkami sojuszników są dwie linie. Pierwsza pokazuje
„DRUŻYNA //” i bieżący rozkaz, druga klawisz i czynność dostępną pod celownikiem. Kafelki
pokazują inicjał, imię, stan, zdrowie i dymek kwestii (`ally_bark`, widoczny `barkShowS`).
Po wejściu w zasięg podnoszenia pojawia się „Przytrzymaj [E] — podnieś: …”.

## Misje liniowe

Pole `allies` poziomu (`src/world/levelSchema.ts`):

```json
"allies": [
  { "id": "nadia", "spawn": { "x": 12, "y": 0, "z": 3 } },
  { "id": "szron", "spawn": { "x": 60, "y": 0, "z": 0 },
    "joinAfter": { "kind": "objective", "id": "mast-1" } }
]
```

`loadLevel` sprawdza id sojusznika, zależność i osiągalność punktu. `RoomScene` czyta `allies`
z układu (albo z `RoomSceneOptions.allies`), dołącza sojuszników na starcie albo po ukończeniu celu,
a przy `resetLevelCombat` (odrodzenie na checkpoincie) stawia całą drużynę przy checkpoincie
z pełnym zdrowiem. Po ukończeniu celu drużyna rzuca kwestię `objective`.

Do dopięcia w `src/scenes/mission.ts` (poza tym zadaniem):

1. `joinAfter` typu `encounter`: po ukończeniu spotkania `this.room.allyDependencyDone('encounter', id)`
   oraz to samo dla spotkań już ukończonych przy wznowieniu z checkpointu.
2. Powrót ewakuowanych przy nowym checkpoincie: w `checkpoint(id)` wywołać `this.room.restoreAllies()`.

## Drużyna w innych trybach

Poza misjami liniowymi gracz sam wybiera drużynę (0–2 członków, `tuning.allies.maxPicked`).

**Wybór.** Sekcja „Drużyna” (`src/ui/squadPicker.ts`, teksty `src/data/ui/squad.pl.json`): karty z portretem,
rolą i stanem; kliknięcie przełącza członka, trzeci wybór wypiera najstarszego. Karta zablokowana pokazuje
warunek. Sekcja jest na tablicy misji (`missionsPanel`, dla zwykłego runu i trybów Przejęcie, Szturm,
Kradzież rdzenia; ukryta przy misji liniowej) oraz na ekranie wyboru zestawu przed areną (`BuildSelect`).
Ostatni wybór pamięta `localStorage` (`neoryder.squad`). Tablica dopisuje do adresu `squad=nadia,szron`.

**Odblokowanie.** Pole `unlock: { mission }` w danych sojusznika (`allySchema`): Szron jest od początku,
Nadia po ukończeniu misji `m02-punkt-kontrolny`. `sanitizeSquad` odrzuca zablokowanych i nieznanych.
`?debug=1` pomija odblokowanie (testy, scena `?squad=`).

**Run i tryby.** `RunScene` czyta `squad=` i zamraża drużynę w stanie runu (`RunState.squad`:
`{ id, hp }`, `hp` 0 = powalony). Każdy `RoomScene` po starcie dołącza członków przy graczu ze zdrowiem
z zapisu (`AllySquad.join`) i oddaje stan w `exportState()`, a `RunManager.completeRoom` go zapisuje. Powalony
przechodzi do następnego pokoju leżący (podnosi go gracz). Odpoczynek i sklep (`RunManager.heal`) leczą drużynę
tym samym ułamkiem zdrowia co gracza; powalony wstaje. Pole `squad` jest opcjonalne, więc `saveVersion`
się nie zmienia. „Kontynuuj run” i odświeżenie strony odtwarzają drużynę ze stanu runu.

**Arena.** `Arena` ma własną `AllySquad` i `SquadPresenter` (te same widoki i HUD co `RoomScene`), wrogowie
wybierają cel przez `squad.targetFor`, drużyna wchodzi przy starcie, „Jeszcze raz” i zmianie buildu, a po fali
wracają ewakuowani. Skład z ekranu buildu albo `?squad=`.

**Balans** (`tuning.allies`, panel lil-gui):

| Wartość              | Domyślnie | Działanie                                                                                 |
| -------------------- | --------- | ----------------------------------------------------------------------------------------- |
| `enemyCountPerAlly`  | 0,25      | +25% liczby wrogów w każdej grupie fal na sojusznika (run, arena, tryb nieskończony)      |
| `enemyHealthPerAlly` | 0,15      | +15% zdrowia wrogów na sojusznika w trybach bez fal (Przejęcie, Szturm, Kradzież rdzenia) |

Pokoje bossa i zagadki są bez zmian.

Zapytania areny: `allies`, `allyKills`, `squadOrder`, `squadPicks`.

## Rozwój drużyny

Każdy uczestnik otrzymuje 3 XP za własne zabójstwo oraz 40 XP za zwycięstwo lub 15 XP za porażkę. Rozliczenie następuje na koniec próby. Powrót do checkpointu misji i przejście do kolejnego pokoju runu zachowują postęp tej próby. Progi poziomów to 0, 120, 320, 650 i 1100 XP. Każdy poziom powyżej pierwszego daje +6% maksymalnego zdrowia i +5% obrażeń.

| Sojusznik | Poziom 2                                                                                                       | Poziom 4                                                                                                                                                |
| --------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nadia     | Namiar oznacza elitę lub bossa na 6 s. Cała drużyna zadaje celowi o 20% więcej obrażeń. Odnowienie 20 s.       | Strzał przebijający trafia do dwóch celów za potrójne obrażenia przy rozkazie skupienia ognia lub przeciw celowi z co najmniej 60% HP. Odnowienie 15 s. |
| Szron     | Tarcza polowa osłania gracza przez 5 s, gdy ma poniżej 40% HP i znajduje się w promieniu 8 m. Odnowienie 30 s. | Granat ogłuszający razi grupę co najmniej trzech wrogów w promieniu 4 m. Ogłuszenie trwa 1,5 s. Odnowienie 18 s.                                        |

W zakładce **Drużyna** warsztatu zakup odblokowuje przedmiot na stałe. Aby przenieść go między sojusznikami, najpierw zdejmij go z aktualnego właściciela. Płyty, amunicja i autostrzykawka pasują do obu postaci. Nadia może też założyć celownik, a Szron chłodnicę. Autostrzykawka podnosi sojusznika po 4 s raz w danej próbie.

W kryjówce `ally xp <id> <n>` dodaje XP, a `ally gear <id> <gearId|none>` zmienia wyposażenie w meta. W scenie walki te komendy działają na lokalnym składzie. W `?scene=ally-test&debug=1` można użyć `ally ability szron tarczaPolowa` i `ally ability nadia namiar`. Stan rozwoju pokazuje `query('allyProgress')`.

## Ograniczenia MVP

- Sojusznicy nie reagują na zagrożenia otoczenia (`HazardSystem` ich nie widzi) i nie mają statusów.
- Bez dźwięku strzałów i głosu (kwestie tylko jako napisy).
- Rozkaz (`T`) zaczyna się od nowa w każdym pokoju.
- Sloty dyrektora wrogów liczą się wokół gracza, także gdy wróg celuje w sojusznika.

## Testy

`tests/unit/allies.test.ts` (dane, wybór celów, maszyna stanów, drużyna w świecie Rapiera, ściana),
`tests/unit/allyScene.test.ts` (scena bez przeglądarki), `tests/e2e/allies.spec.ts`.
