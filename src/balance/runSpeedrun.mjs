import { readFile } from 'node:fs/promises';
import { withBalanceModule, writeFormatted } from './balanceCli.mjs';
const file = 'src/data/modes/speedrun.json',
  modes = 'docs/systems/modes.md',
  report = 'docs/balance-na-czas.md';
const data = JSON.parse(await readFile(file, 'utf8'));
const triple = (t) => [t.gold, t.silver, t.bronze].join('/');
const breakdown = (r) =>
  [r.routeS, r.timerS, r.combatS].map((n) => n.toFixed(1)).join(' / ');
await withBalanceModule(
  '/src/balance/speedrunModel.ts',
  async ({ modelSpeedruns, sustainedSpeed }) => {
    const rows = modelSpeedruns();
    for (const r of rows)
      console.log(
        r.id,
        triple(data.missions[r.id]),
        '→',
        triple(r.medals),
        breakdown(r),
      );
    if (!process.argv.includes('--write')) return;
    const previous = await readFile(report, 'utf8').catch((error) => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    const history = new Map(
      [
        ...previous.matchAll(/^\|\s*(m\d\d-[\w-]+)\s*\|\s*(\d+\/\d+\/\d+)/gm),
      ].map((m) => [m[1], m[2]]),
    );
    const description =
      'Model sumuje ruch, obowiązkowe timery i najszybsze czyszczenie blokujących spotkań spośród Ostrza, Mocy i Strzelca. Czas ruchu mnożymy przez 1,15: kontrola M12 pokazała, że automat biegł o 30% wolniej od modelu, a sprawny gracz traci na zakrętach mniej. Złoto wynosi 110% modelu. Srebro i brąz wynoszą 135% i 180% niezaokrąglonego złota. Każdy próg zaokrąglamy w górę do 5 s.';
    const table = [
      '| Misja | Złoto | Srebro | Brąz | Trasa / timery / walka (s) |',
      '|---|---:|---:|---:|---|',
      ...rows.map(
        (r) =>
          `| ${r.id} | ${r.medals.gold} | ${r.medals.silver} | ${r.medals.bronze} | ${breakdown(r)} |`,
      ),
    ];
    const system = await readFile(modes, 'utf8');
    const section = /### Progi w sekundach[\s\S]*?(?=## Wyzwanie tygodnia)/g;
    if ([...system.matchAll(section)].length !== 1)
      throw new Error('Nie znaleziono jednej tabeli progów.');
    const lines = [
      '# Kalibracja prób „Na czas”',
      '',
      description,
      '',
      `Średnia prędkość wynosi ${sustainedSpeed().toFixed(2)} m/s. Porównujemy pełny cykl sprint/regeneracja w marszu z cyklem marsz/doskok, z kosztem staminy, opóźnieniem i odnowieniem. Model stosuje zwycięską średnią także na krótkich odcinkach. Odprawa, radio przy wyjściu, opcjonalne interakcje i limity porażki dodają 0 s.`,
      '',
      'Kolejność z objectiveOrder jest sprawdzana względem unlockAfter. W obrębie odcinka między celami punkty kontrolne i strefy radia trafiają w miejsce najmniejszego wydłużenia łamanej. Sygnały odrodzenia podczas obrony dodają 0 m. Odcinek bez opisanej drogi w poziomie bez znaczników ma mnożnik 1,25. Punkty modelują trasę orientacyjną, bez rekonstrukcji kolizji, utraty prędkości na zakręcie i resetów. Czasy zapalników liczymy przy celu. Walka wewnątrz obrony dodaje 0 s.',
      '',
      'W M16 i M18 odległości pochodzą z grafu ArenaNavigation używanego przez eskortę. NPC idzie do stanowiska i wyjścia. Kraty wymagające pominiętego celu opcjonalnego są zamknięte. Scenariusz zakłada 0 alarmów opcjonalnych. W M12 droga na podwyższone stanowiska biegnie po schodach i kładce z geometrii poziomu. W M11 zakładamy trzy czynne węzły i 0 napraw.',
      '',
      '| Misja | Przed Z/S/B | Po Z/S/B | Trasa / timery / walka (s) | Model (s) |',
      '|---|---|---|---|---:|',
      ...rows.map(
        (r) =>
          `| ${r.id} | ${history.get(r.id) ?? triple(data.missions[r.id])} | ${triple(r.medals)} | ${breakdown(r)} | ${r.model.toFixed(1)} |`,
      ),
    ];
    const parts = (list) =>
      list.map((x) => `${x.id} ${x.seconds.toFixed(1)} s`).join(', ') || '—';
    for (const r of rows)
      lines.push(
        '',
        `## ${r.id}`,
        '',
        `${r.path.meters.toFixed(1)} m: ${r.path.stops.map((s) => s.id).join(' → ')}.`,
        '',
        `Timery: ${parts(r.timers)}. Walka: ${parts(r.fights)}. Omijalne (0 s): ${r.optional.join(', ') || '—'}. Podczas obrony lub transferu (0 dodatkowych s): ${r.covered.join(', ') || '—'}. ${r.notes.join(' ')}`,
      );
    const live =
      previous.split('## Kontrola na żywo')[1] ??
      '\n\nBrak pomiaru przejścia.\n';
    await writeFormatted(
      report,
      [...lines, '', '## Kontrola na żywo' + live].join('\n'),
    );
    await writeFormatted(
      modes,
      system.replace(
        section,
        ['### Progi w sekundach', '', description, '', ...table, '', ''].join(
          '\n',
        ),
      ),
    );
    data.missions = Object.fromEntries(rows.map((r) => [r.id, r.medals]));
    await writeFormatted(file, JSON.stringify(data));
  },
);
