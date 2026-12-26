# Elementy interaktywne pokoi (mechanizmy)

Kod: `src/world/mechanismSchema.ts` (dane), `src/world/mechanisms.ts` (symulacja),
`src/render/mechanismView.ts` (widok). Kontrakt: `docs/api.md`. Liczby: `tuning.mechanisms`.
Scena: `?scene=room-test&room=mechanismYard&debug=1` (wszystkie typy na jednym placu);
konsola: `mechanism list`, `mechanism use <id>`; `query('mechanisms')`.

Mechanizm = **wyzwalacze** (przełącznik pod klawiszem interakcji `E` albo cel do trafienia) → **skutki**.
Ma wynikać z miejsca i pomagać w walce: suwnica w hali, zawór w kotłowni, rozdzielnia w biurze.
Na mapę wystarczą 1–3 mechanizmy, różne między mapami.

## Dane

`RoomDefinition.mechanisms` (w generatorze: `arena.roomMeta({ mechanisms: [...] })`):

```js
{
  id: 'crane', prompt: 'dropLoad', mode: 'once',
  triggers: [{ kind: 'switch', look: 'lever', position: vec(-8, 1.35, 9.15), yaw: 0 }],
  effects: [{
    kind: 'mover', motion: 'drop', from: vec(-8, 7, 1), to: vec(-8, 1.3, 1),
    size: vec(6, 2.6, 2.4), model: 'port_container_20_navy', ropeTopY: 14,
  }],
}
```

| Pole                 | Znaczenie                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mode`               | `once` raz na pokój; `toggle` włącz/wyłącz; `repeat` działa, wraca i odnawia się                                                                       |
| `prompt`, `promptOn` | klucz z `src/data/ui/mechanisms.pl.json` i wersji EN; `promptOn` dla włączonego `toggle`                                                               |
| `delayS`             | zapowiedź; domyślnie `warnS` dla strefy, wybuchu i spadającego ładunku, 0 dla reszty                                                                   |
| `holdS`, `cooldownS` | tylko `repeat`: czas działania części ruchomych i świateł, potem odnowienie                                                                            |
| `triggers: switch`   | `position` = środek płyty **na powierzchni ściany**, `yaw` 0 = przodem do +Z; `look` `lever`/`button`/`valve`/`breaker`/`none`; `size` bryły celowania |
| `triggers: target`   | bryła do zniszczenia (`position` środek, `size`, `health`, `model`); tylko `once`                                                                      |

`look: 'none'` nie rysuje nic: wygląd daje dekoracja mapy (szafa grająca, skrzynia).

| Skutek                     | Pola                                                                         | Działanie                                                                                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `mover`                    | `from`, `to` (środki), `size`, `yaw` (ćwiartki), `model`/`material`, `moveS` | przesuwana bryła z kolizją. Ruch tylko w pionie = **platforma wożąca postacie**. Staje `moverClearM` przed postacią na drodze, a gdy ktoś wpadnie na jej czoło, cofa się |
| `mover` + `motion: 'drop'` | jw. oraz `ropeTopY`, `shockM` (zasięg fali)                                  | ładunek spada, miażdży (obrażenia na konto gracza), ocalałych przestawia obok; zostaje jako osłona. Tylko `once`                                                         |
| `zone`                     | `element` `steam`/`electric`/`fire`/`frost`, `position`, `size`, `durationS` | strefa co `zoneTickS` rani i nakłada status                                                                                                                              |
| `blast`                    | `position`, `radiusM`, `damage`                                              | wybuch                                                                                                                                                                   |
| `lights`                   | `area {x0,x1,z0,z1}`, `y0`, `y1`, `stun`                                     | gasi lampy pokoju w obszarze; wrogowie w środku ogłuszeni na `darkStunS` (nie częściej niż co `darkStunCooldownS`)                                                       |
| `hazards`                  | `ids`, `action` `off`/`on`/`detonate`                                        | wyłącza zagrożenia pokoju, trzyma je nieczynne do włączenia albo detonuje beczki                                                                                         |
| `line`                     | `ids` (pola `drive` elementów `setPieces`)                                   | hamuje taśmy, ramiona, prasy i drzwi danej linii, dopóki mechanizm jest włączony                                                                                         |
| `supply`                   | `heal`, `energy`                                                             | zapas dla gracza. Tylko `once`                                                                                                                                           |
| `message`                  | `text`                                                                       | komunikat z `messages`                                                                                                                                                   |
| `cue`                      | `cue`, `position`, `loop`                                                    | dźwięk w miejscu                                                                                                                                                         |

Walidator sprawdza id zagrożeń, zgodność trybu ze skutkami i to, czy ruchoma część nie nachodzi na punkt startu.

## Zasady gry

- Gracz dostaje od mechanizmów `playerDamageFraction` obrażeń; strefy i wybuchy nie rozróżniają stron.
- Groźny skutek zawsze poprzedza zapowiedź: pulsujący bursztynowy obrys na podłodze i sygnał dźwiękowy.
- Przełącznik działa tylko bez ściany między graczem a nim. Bryła, w której jest osadzony (ściana, szafa, skrzynia), go
  nie zasłania, ale płytki (`look` inne niż `none`) używa się wyłącznie od przodu (`yaw`). Dlatego przed płytką musi być
  miejsce dla gracza: słup zastawiony straganem daje przełącznik nie do użycia.
- Klawisz interakcji dzieli wejście z Mocą 2: gdy celownik wskazuje gotowy przełącznik, moc nie wychodzi.
- **Nawigacja wrogów** traktuje obie pozycje części ruchomej jako przeszkody (`mechanismObstacles`):
  zadziałanie nigdy nie odcina im trasy, ale też nigdy nie przejdą przez otwarte przejście. Dlatego roletą
  lub drzwiami zamykaj tylko schowek z zapasem, nie część areny, a platformą nie zastępuj jedynych schodów.
- Po zwycięstwie (`victoryHold`) mechanizmy nie mają kogo ranić.

## Widok

Lampka: pulsujący bursztyn = gotowy, zieleń = działa, przygaszona = odnawia się lub zużyty.
Zapowiedź strefy jest zawsze bursztynowa; działająca strefa ma barwę żywiołu, a prąd dodatkowo łuki wyładowań
(`tuning.mechanisms.view.arc*`). Model części ruchomej stoi na y = 0 (spód bryły `size`), nie w jej środku.
Modele `mech_*` (`tools/blender/sets/mechanisms.py`): płyta i osobny uchwyt z początkiem w osi obrotu.
Bez modeli zostaje sama lampka i bryły zastępcze części ruchomych.
