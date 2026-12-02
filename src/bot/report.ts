import type { Vec3 } from '../core/math';
export interface MissionResult {
  id: string;
  success: boolean;
  reason: string;
  position: Vec3;
  target: string;
  time: number;
  model: number;
  routeS: number;
  timerS: number;
  combatS: number;
  gold: number;
  bronze: number;
  replay: string;
}
const seconds = (s: number) => s.toFixed(1);
function outcome(r: MissionResult | undefined) {
  if (!r) return '—';
  return (r.success ? 'ukończona' : 'porażka') + ' · ' + seconds(r.time);
}
export function renderReport(
  normal: MissionResult[],
  assist: MissionResult[],
  seed: string,
  difficulty: string,
) {
  const rows = [
    '# Bot misji fabularnych',
    '',
    'Seed `' +
      seed +
      '`, trudność `' +
      difficulty +
      '`. Czasy symulacji w sekundach. Δ = czas ukończonej próby normalnej minus model.',
    '',
    '| Misja | Bez assist · s | Assist · s | Trasa / timery / walka | Model | Złoto | Δ | Diagnoza bez assist / assist |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ];
  const ids = [...new Set([...normal, ...assist].map((r) => r.id))].sort();
  for (const id of ids) {
    const n = normal.find((r) => r.id === id),
      a = assist.find((r) => r.id === id),
      m = (n ?? a)!;
    const failure = (r: MissionResult | undefined) =>
      r && !r.success
        ? '[' +
          r.reason +
          ' przy ' +
          r.target +
          ' (' +
          [r.position.x, r.position.y, r.position.z]
            .map(Math.round)
            .join(', ') +
          ')](../' +
          r.replay +
          ')'
        : '—';
    rows.push(
      '| ' +
        [
          id,
          outcome(n),
          outcome(a),
          [m.routeS, m.timerS, m.combatS].map(seconds).join(' / '),
          seconds(m.model),
          m.gold,
          n?.success ? seconds(n.time - n.model) : '—',
          failure(n) + ' / ' + failure(a),
        ].join(' | ') +
        ' |',
    );
  }
  const list = (items: MissionResult[]) =>
    items.map((r) => r.id + ' (' + seconds(r.time) + ' s)').join(', ') ||
    'brak';
  rows.push(
    '',
    'Ukończenia bez assist: ' +
      normal.filter((r) => r.success).length +
      '/' +
      normal.length +
      '. Assist: ' +
      assist.filter((r) => r.success).length +
      '/' +
      assist.length +
      '.',
    '',
    'Szybciej niż złoto bez assist: ' +
      list(normal.filter((r) => r.success && r.time < r.gold)) +
      '.',
    '',
    'Wolniej niż brąz bez assist: ' +
      list(normal.filter((r) => r.success && r.time > r.bronze)) +
      '.',
    '',
    'Upadki wymagające sprawdzenia granicy mapy: ' +
      ([...normal, ...assist]
        .filter((r) => r.reason === 'wypadnięcie poniżej poziomu')
        .map((r) => '[' + r.id + ' przy ' + r.target + '](../' + r.replay + ')')
        .join(', ') || 'brak') +
      '.',
    '',
    'Replay przy każdej porażce wskazuje lokalny plik. Ukończenie tej samej misji w drugim trybie potwierdza dostępność wyjścia w tamtej próbie. Samo utknięcie lub przekroczenie czasu nie potwierdza błędu mapy.',
    '',
  );
  return rows.join('\n');
}
