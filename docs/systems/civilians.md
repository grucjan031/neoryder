# Cywile — naukowcy Kurogane Arms i pracownicy stacji TV

Neutralne postacie w pokojach walki: nie atakują, nie są przeciwnikami ani
sojusznikami. Nie uczestniczą w dyrektorze walki, aim assist, celowaniu wrogów,
liczeniu zabójstw wrogów ani warunku ukończenia pokoju. Brak nagród i kar.

## Dane i symulacja

W run12 identyfikator definicji w spawnie określa zawód i strój. Prezenter ma marynarkę i krawat, operator bluzę i ładownice, realizator zestaw słuchawkowy z mikrofonem, technik kamizelkę i pas narzędziowy, a asystentka fartuch roboczy na koszuli i identyfikator produkcji. Każdy ma osobny plik `src/data/civilians/tv*.json` z częściami garderoby i paletą. Pole `materialColors` wariantu pozwala nadać tkaninom, włosom i skórze osobne odcienie. Dodatki ekipy powstają na szkielecie cywila w `tools/arenas/run/_run12Crew.mjs`. Wszystkie pięć ról korzysta z parametrów percepcji, ruchu i zdrowia naukowca, tej samej maszyny stanów i tej samej fizyki trafień.

`src/data/civilians/scientist.json`, walidacja zod w `civilianSchema.ts`:
`id`, `model`, `clothingVariants` (`parts`, `coatColor`, `pantsColor`, `accent`),
`maxHealth`, `fleeSpeedMps`, `visionRangeM`, `visionAngleDeg` (pełny kąt),
`reactionS`. Początkowo 40 HP, bieg 5 m/s, wzrok 18 m / 160°, reakcja 0,3 s.
Pozostałe liczby są w `tuning.civilians`, dostępne w lil-gui.

Pokój przyjmuje opcjonalne `civilians: [{ id, position, yaw? }]` i `hideSpots`.
Pozycja oznacza stopy, yaw jest w radianach, przód modelu to +Z. Powtórzenie
id definicji tworzy odrębne encje. Pokoje bez `civilians` działają jak wcześniej.

Maszyna `idle → fleeing → crouching`; `dead` jest końcowy. Gracz musi być
w zasięgu, kącie i linii wzroku przez cały czas reakcji. Utrata widoczności
przed reakcją zeruje licznik; po panice postać kontynuuje ucieczkę bez
ponownego wykrywania. Kucanie trwa do końca pokoju, nawet gdy gracz podejdzie.

Bez `hideSpots` kandydaci powstają z rogów i środków krawędzi podłogi oraz
okolic bloków. Odwrócone bloki uwzględniają yaw. Kandydat musi mieć podparcie,
wolną przestrzeń i trasę nawigacji. Preferencja: brak linii wzroku z wysokości
kucającej postaci, następnie większa odległość od gracza. Remisy rozstrzyga
osobny `Rng.fork`, deterministycznie dla seeda. Rezerwacje wykluczają sąsiednie
miejsca i pozostają do końca pokoju. Gdy brakuje osiągalnych kryjówek, cywil
pozostaje w stanie ucieczki i ponawia wybór; nie przenika przez ścianę.

`CivilianPopulation.step` działa w stałym kroku sceny. Ruch używa istniejącej
nawigacji oraz kontrolera postaci Rapiera z kolizją świata. Stan do odczytu
jest serializowalny; nie zawiera Three.js ani DOM. Nie zmienia formatu zapisu runu.

Opcjonalne pole `idleClip` (`Idle_Loop` | `Idle_Talking_Loop` | `Dance_Loop`)
wybiera klip bezczynności; panika, kucanie i ragdoll działają bez zmian. Faza
klipu startuje z deterministycznym przesunięciem z id encji, więc goście nie
poruszają się synchronicznie. Pasażerowie metra (run16): `metroCommuter`
(czeka) i `metroTalker` (rozmawia), garnitury na modelu `npc_tv_crew`. Goście klubu „PULS” (run15): `clubDancer` (taniec)
i `clubPatron` (rozmowa przy barze), stroje w ciemnych tkaninach z akcentami
z palety ADR 0006, zdrowie i prędkość jak naukowiec, ale `visionRangeM` 11
i `reactionS` 0,6 (głośna muzyka). Klipy bezczynności są wypiekane w `poses.json`.

## Obrażenia i widok

Każdy cywil ma neutralną encję, `Stats`, `Health` oraz hurtbox. Grupa kolizji
Enemy pozwala istniejącym zapytaniom broni i ostrza wykryć trafienie; logika
nie rejestruje cywila w `EnemyManager`. `DamageSystem` przyjmuje wyłącznie
obrażenia gracza, w tym moce i odbite przez niego pociski. Wrogowie ani
sojusznicy nie ranią naukowców. Śmierć usuwa hurtbox i wyłącza collider,
emituje `civilianKilled { id, by }`; panika emituje `civilianPanicked { id }`.

Widok współdzieli cache modeli, klipy i wybór części stroju z postaciami hubu
(`render/npcAssets.ts`, kompatybilne eksporty w `scenes/hubNpcs.ts`). Fartuch
`top_coat` ma sterylną biel/szarość, spodnie są ciemne; akcenty zgodne z ADR 0006.
Bezczynność: `idleClip` definicji (domyślnie `Idle_Loop`), bieg: `Jog_Fwd_Loop`, schowanie: `Crouch_Idle_Loop`.
W chwili śmierci dziesięć ciał Rapiera przejmuje ruch tułowia z miednicą,
głowy i po dwóch segmentów każdej kończyny. Pozycje początkowe odpowiadają fazie
klipu oraz przejścia między animacjami. Próbki przegubów z oryginalnego GLB
zapisano w milimetrach w `src/data/civilians/rig/poses.json`. Po zmianie szkieletu
lub klipów można je odtworzyć poleceniem `node tools/bakeCivilianPose.mjs`.
Ciała dziedziczą prędkość ruchu cywila. Punkt trafienia wybiera segment,
kierunek i odrzut z `damage_dealt` wyznaczają impuls. Przy braku punktu
uderzenie działa na górę tułowia. Kolana i łokcie mają zawiasy z limitem
zgięcia liczonym względem anatomicznego wyprostu.

Symulacja korzysta z kroku świata pokoju. Widok interpoluje kolejne pozycje
i kwaterniony segmentów oraz ustawia kości modelu w kolejności od rodzica do
dziecka. Warstwa `Corpse` umożliwia kontakty ze statyką i innymi ciałami
cywili. Limity, masy, tarcie, tłumienie, progi spoczynku i impuls są dostępne
w panelu `civilians.ragdoll`. Po osiądnięciu lub po upływie `maxSimS` ciało
zostaje w ostatniej pozie. Przekroczenie `maxActive` zamraża najstarsze
aktywne ciało. Po wyczerpaniu `maxBodies` najstarszy zestaw brył przechodzi
do kolejnego cywila. Jego poprzedni właściciel zachowuje pozę do końca pokoju.
W migawce `deathS` nadal zatrzymuje się na `fallDurationS`. Zakończenie
symulacji upadku wskazuje `ragdoll.frozen`. Przy pełnym budżecie fizyki
pokoju spawn przeciwnika może odzyskać najstarszy zestaw brył cywila.

## Sprawdzenie ręczne (30 sekund)

Uruchom `?scene=scientist-test&seed=scientists`. W pokoju są trzej naukowcy,
osłony i fala dwóch wrogów po 8 sekundach. Sprawdź:

- Naukowcy widzą start gracza, biegną do różnych kryjówek, omijają osłony
  i pozostają w kuckach po podejściu gracza. Powtórzenie seeda daje ten sam wybór.
- Biały fartuch i ciemne spodnie, brak czerwonej poświaty i broni.
- Strzał, ostrze i moc zadają obrażenia; wrogowie ignorują naukowców.
- Śmiertelne trafienie przewraca ciało od uderzenia, również z kucek;
  ciało pozostaje po zabiciu wrogów i otwarciu wyjścia.
- Celownik wspomagający wybiera wrogów; żywi naukowcy nie blokują ukończenia.

Debug: `civilian spawn scientist` dodaje postać przed graczem,
`query('civilians')` zwraca HP, pozycje, stan, kryjówki i kierunki upadku.
`civilian status` wypisuje stan i pozycję każdego cywila, a `civilian kill`
zadaje śmiertelne obrażenia najbliższemu żywemu (ta sama ścieżka co trafienie gracza:
`damage_dealt` → upadek ciała → `civilianKilled`). Działa w każdej scenie pokoju
z cywilami, np. `?scene=room-test&room=run8`.
W spacerze `?scene=map-walk&map=run5` personel kliniki korzysta z tej samej symulacji i animacji ucieczki, kucania oraz śmierci, przy zatrzymanych falach wrogów.
W `?scene=ragdoll-test&debug=1` czterech naukowców stoi na schodach, podeście
i obok krawędzi. Komenda `civilian kill 1 0 0 18` trafia najbliższego żywego
cywila od lewej. Porównaj z `civilian kill -1 0 0 6`. Sprawdź kontakt biodra
ze stopniem, zgięcie kolan i łokci po spadnięciu oraz przejście gracza przez
leżące ciało. Komendą `civilian spawn scientist` dodasz kolejne postacie.
Testy opisują `civilians.test.ts`, `civilianRagdoll.test.ts` i `mapWalkCivilians.test.ts`.
