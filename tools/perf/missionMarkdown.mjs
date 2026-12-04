const fixed = (value) => (value == null ? '—' : value.toFixed(1));
const cell = (value) =>
  String(value).replaceAll('|', '\\|').replace(/\s+/g, ' ');

export function missionMarkdown(report, budget) {
  const lines = [
    `Pomiar ${report.date} · ${report.options.quality} · ${report.options.uncapped ? 'bez vsync' : 'vsync'} · ${report.options.viewport} · ${report.gpuInfo?.renderer ?? 'GPU nierozpoznane'}`,
    '',
  ];
  const row = (cells) => lines.push('| ' + cells.map(cell).join(' | ') + ' |');
  const header = (cells) => {
    row(cells);
    row(cells.map(() => '---'));
  };
  const errors = [];
  if (report.launchError)
    lines.push(
      'Chromium nie wystartował. ' + cell(report.launchError.split('\n')[0]),
      '',
    );
  const results = report.runs[0]?.results ?? [];
  const repetitions = (scenario, name) =>
    report.runs.map((run) =>
      run.results.find((r) => r.scenario === scenario && r.name === name),
    );
  const paired = (runs, fn) =>
    runs.map((r, i) => (r.error ? `błąd p${i + 1}` : fn(r))).join(' / ');
  const warned = (r) =>
    !r.error &&
    ((!report.options.uncapped &&
      (r.stats.low1Fps < budget.low1Fps || r.stats.p99Ms > budget.p99Ms)) ||
      r.transition.timeToPlayingMs > budget.playingMs ||
      r.first3s?.maxMs > budget.firstMaxMs ||
      r.maxCalls > budget.calls);
  const missions = results.filter((r) => r.scenario === 'missions');
  if (missions.length) {
    header([
      'Misja',
      'Do playing (s)',
      'Max po starcie (ms)',
      'Avg FPS',
      '1% low',
      'p99 (ms)',
      'Klatki > 33,3 ms',
      'Najgorszy widok (cel, kąt, calls, tys. trójkątów, pipeline ms)',
      'Sterta MB (start → koniec)',
    ]);
    for (const { name } of missions) {
      const runs = repetitions('missions', name);
      row([
        name + (runs.some(warned) ? ' ⚠' : ''),
        ...[
          (r) => fixed(r.transition.timeToPlayingMs / 1000),
          (r) => fixed(r.first3s?.maxMs),
          (r) => fixed(r.stats.avgFps),
          (r) => fixed(r.stats.low1Fps),
          (r) => fixed(r.stats.p99Ms),
          (r) => r.stats.over33,
          (r) => {
            const v = r.worstView;
            return `${v.label} (${v.yaw}°), ${v.calls}, ${fixed(v.triangles / 1000)}, ${fixed(v.pipeline[v.metric])} ${v.metric === 'gpuMs' ? 'GPU' : 'CPU'}`;
          },
          (r) => fixed(r.heapBeforeMB) + ' → ' + fixed(r.heapAfterMB),
        ].map((fn) => paired(runs, fn)),
      ]);
    }
  }
  if (results.some((r) => r.scenario === 'memory')) {
    lines.push(
      '',
      'Pamięć po powrocie do kryjówki. Oba przejścia przeładowują dokument. Każda próbka pochodzi z nowego startu kryjówki po GC.',
      '',
    );
    const runs = repetitions('memory', 'm01-maszty');
    header(['Cykl', 'Sterta JS (MB)', 'Geometrie', 'Tekstury']);
    const memoryRow = (label, samples) =>
      row([
        label,
        ...['heapBytes', 'geometries', 'textures'].map((key) =>
          samples
            .map((s) =>
              !s ? '—' : key === 'heapBytes' ? fixed(s[key] / 1048576) : s[key],
            )
            .join(' / '),
        ),
      ]);
    for (let i = 0; i < 4; i++)
      memoryRow(
        i + 1,
        runs.map((r) => r.cycles?.[i]),
      );
    memoryRow(
      'Przyrost 1→4',
      runs.map((r) => r.growth),
    );
  }
  for (const run of report.runs)
    for (const r of run.results) {
      if (r.error)
        errors.push(`- p${run.run} ${r.scenario}/${r.name} — ${cell(r.error)}`);
    }
  if (errors.length) lines.push('', ...errors);
  return lines.join('\n') + '\n';
}
