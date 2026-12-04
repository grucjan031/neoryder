import { readFile } from 'node:fs/promises';
import { withBalanceModule, writeFormatted } from './balanceCli.mjs';
const file = 'src/data/modes/speedrun.json',
  modes = 'docs/systems/modes.md',
  report = 'docs/balance-na-czas.md';
const data = JSON.parse(await readFile(file, 'utf8'));
const runs = JSON.parse(await readFile('docs/bot-misje.json', 'utf8'));
if (
  runs.difficulty !== 'normal' ||
  runs.seed !== 'r24' ||
  runs.normal.length !== Object.keys(data.missions).length ||
  new Set(runs.normal.map((r) => r.id)).size !== runs.normal.length ||
  runs.normal.some(
    (r) => !data.missions[r.id] || !Number.isFinite(r.time) || r.time <= 0,
  )
)
  throw Error('Kalibracja wymaga pełnej serii normalnej r24.');
const botTimes = new Map(
  runs.normal.filter((r) => r.success).map((r) => [r.id, r.time]),
);
const triple = (t) => [t.gold, t.silver, t.bronze].join('/');
const breakdown = (r) =>
  [r.routeS, r.timerS, r.combatS].map((n) => n.toFixed(1)).join(' / ');
await withBalanceModule(
  '/src/balance/speedrunModel.ts',
  async ({ modelSpeedruns, sustainedSpeed }) => {
    const rows = modelSpeedruns(botTimes);
    for (const r of rows)
      console.log(
        r.id,
        triple(data.missions[r.id]),
        '→',
        triple(r.medals),
        breakdown(r),
      );
    if (!process.argv.includes('--write')) return;
    const previous = await readFile(report, 'utf8');
    const history = new Map(
      previous
        .split('\n')
        .filter((l) => /^\|\s*m\d\d-/.test(l))
        .map((line) => {
          const [id, ...cells] = line
            .split('|')
            .slice(1, -1)
            .map((s) => s.trim());
          const entry = previous.includes('Model przed')
            ? [cells[0], cells[4]]
            : [cells[3], cells[1]];
          if (
            !Number.isFinite(Number(entry[0])) ||
            !/^\d+\/\d+\/\d+$/.test(entry[1])
          )
            throw Error('Niepoprawna historyczna kalibracja ' + id);
          return [id, entry];
        }),
    );
    if (rows.some((r) => !history.has(r.id)))
      throw Error('Brak historycznego wyniku misji w raporcie kalibracji.');
    const description =
      'Podstawą jest mniejszy z dwóch czasów: modelu i ukończonej próby bota r24 na Normalnym bez assist. Przy porażce decyduje model. Złoto wynosi 110% podstawy, co najmniej sumę obowiązkowych timerów. Srebro i brąz wynoszą 135% i 180% niezaokrąglonego złota. Każdy próg zaokrąglamy w górę do 5 s. Jeśli brąz po zaokrągleniu jest krótszy niż ukończona próba normalna, podnosimy go do 110% czasu bota, również w górę do 5 s.';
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
      'Kolejność z objectiveOrder jest sprawdzana względem unlockAfter. W obrębie odcinka między celami punkty kontrolne i strefy radia trafiają w miejsce najmniejszego wydłużenia łamanej. Sygnały odrodzenia podczas obrony dodają 0 m. Odcinek bez opisanej drogi w poziomie bez znaczników ma mnożnik 1,25. Punkty modelują trasę orientacyjną, bez rekonstrukcji kolizji, utraty prędkości na zakręcie i resetów. Mnożnik ruchu 1,15 pochodzi z kontroli M12. Od chwili uzbrojenia zapalnik odlicza również podczas marszu. Przy obronie przed wyjściem można podejść do krawędzi strefy jeszcze w trakcie odliczania. Walka wewnątrz obrony dodaje 0 s.',
      '',
      'W M16 i M18 odległości pochodzą z grafu ArenaNavigation używanego przez eskortę. NPC idzie do stanowiska i wyjścia. Kraty wymagające pominiętego celu opcjonalnego są zamknięte. Scenariusz zakłada 0 alarmów opcjonalnych. W M12 droga na podwyższone stanowiska biegnie po schodach i kładce z geometrii poziomu. W M11 zakładamy trzy czynne węzły i 0 napraw.',
      '',
      '| Misja | Model przed | Model po | Bot normal | Bot assist | Przed Z/S/B | Po Z/S/B | Źródło | Trasa / timery / walka (s) |',
      '|---|---:|---:|---|---|---|---|---|---|',
      ...rows.map(
        (r) =>
          `| ${r.id} | ${history.get(r.id)[0]} | ${r.model.toFixed(1)} | ${outcome(runs.normal, r.id)} | ${outcome(runs.assist, r.id)} | ${history.get(r.id)[1]} | ${triple(r.medals)} | ${r.bot < r.model ? 'bot' : 'model'}${r.bronzeRaised ? ', brąz z bota' : ''} | ${breakdown(r)} |`,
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
        '',
        'Odcinki normalne (czas / widoczny przeciwnik / postęp celu, sekundy; liczniki nakładają się): ' +
          runs.normal
            .find((b) => b.id === r.id)
            .segments.map(
              (s) =>
                s.target +
                ' ' +
                [s.steps, s.combatSteps, s.progressSteps]
                  .map((n) => (n * runs.stepS).toFixed(1))
                  .join('/'),
            )
            .join(', ') +
          '.',
        deviation(
          r,
          runs.normal.find((b) => b.id === r.id),
        ),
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
    await withBalanceModule('/src/bot/report.ts', async ({ renderReport }) => {
      const updated = (list) =>
        list.map((b) => {
          const { model, routeS, timerS, combatS, medals } = rows.find(
            (r) => r.id === b.id,
          );
          return { ...b, model, routeS, timerS, combatS, ...medals };
        });
      await writeFormatted(
        'docs/bot-misje.md',
        renderReport(
          updated(runs.normal),
          updated(runs.assist),
          runs.seed,
          runs.difficulty,
        ),
      );
    });
  },
);
function outcome(list, id) {
  const run = list.find((r) => r.id === id);
  return run ? (run.success ? '' : 'porażka ') + run.time.toFixed(1) : '—';
}
function deviation(model, run) {
  if (!run.success || Math.abs(run.time / model.model - 1) <= 0.2) return '';
  const slowest = run.segments.reduce((a, b) => (a.steps >= b.steps ? a : b));
  const seconds = (steps) => (steps * runs.stepS).toFixed(1);
  let note = `Odchylenie ${Math.round((run.time / model.model - 1) * 100)}%. Najdłuższy odcinek prowadzi do \`${slowest.target}\` i zajmuje ${seconds(slowest.steps)} s, w tym ${seconds(slowest.combatSteps)} s z widocznym wrogiem i ${seconds(slowest.progressSteps)} s rosnącego postępu celu. Model całej misji przewiduje ${model.routeS.toFixed(1)} s ruchu, ${model.timerS.toFixed(1)} s timerów i ${model.combatS.toFixed(1)} s blokujących walk.`;
  const states = {};
  for (const segment of run.segments)
    for (const [status, steps] of Object.entries(segment.payloadSteps))
      states[status] = (states[status] ?? 0) + steps;
  if (Object.keys(states).length)
    note +=
      ' Stany wagonu w całej próbie (s) — ' +
      Object.entries(states)
        .map(([id, steps]) => id + ' ' + seconds(steps))
        .join(', ') +
      '.';
  return '\n' + note;
}
