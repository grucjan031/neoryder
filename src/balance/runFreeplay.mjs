import { withBalanceModule, writeFormatted } from './balanceCli.mjs';
await withBalanceModule(
  '/src/balance/freeplayVariety.ts',
  async ({ simulateHourSet }) => {
    const runs = simulateHourSet();
    const before = runs.map((r) => r.before),
      after = runs.map((r) => r.after);
    const sum = (rows, key) => rows.reduce((n, r) => n + r[key], 0);
    const max = (rows, key) => Math.max(...rows.map((r) => r[key]));
    const avgJ = (rows) =>
      rows.reduce((n, r) => n + r.jaccard * (r.waves - 1), 0) /
      (sum(rows, 'waves') - rows.length);
    const repeatPct = (rows) =>
      (100 * sum(rows, 'repeatedOffers')) / sum(rows, 'offers');
    const lines = [
      '# Godzina freeplay',
      '',
      'Dziesięć prób solo na normalnym poziomie, F6-1 do F6-10. N oznacza ukończone fale w 3600 s. Plan i mutatory używają tego samego seeda bazowego. Arena przygotowuje mutatory, losuje grupy z forka endless:wave:N, po wyczyszczeniu przygotowuje następne mutatory, potem losuje ofertę. Fork zależy od seeda i etykiety, więc inne losowania i tasowanie kolejki spawnów nie przesuwają planu. Gracz wybiera pierwszy implant z oferty.',
      '',
      'Czas obejmuje przerwę przed falą, spawn wszystkich jednostek i najszybszy TTK z trzech ścieżek. Wzrost HP i mnożnik wydarzenia skalują czas zadawania obrażeń, dojście jest osobne. Oferta i przyrost liczby pokojów kosztują po 8 s. Pokoje gra rozlicza na końcu próby, symulacja księguje wybór przy zdobyciu uprawnienia. Nowości składu, wydarzenia i zagrożenia liczymy na początku fali, implanty przy ofercie. Liczymy także czas do końca godziny. Powtórzenie kombinacji oznacza ponowne wylosowanie widzianego zestawu.',
      '',
      '| Metryka | Cel | Przed | Po | Wynik |',
      '|---|---|---:|---:|---|',
    ];
    let passed = true;
    const metric = (label, goal, calc, test) => {
      const a = calc(before),
        b = calc(after);
      const ok = test ? test(after) : undefined;
      if (ok === false) passed = false;
      lines.push(
        `| ${label} | ${goal} | ${a.toFixed(2)} | ${b.toFixed(2)} | ${ok === undefined ? 'opis' : ok ? '✓' : '✗'} |`,
      );
    };
    metric(
      'Identyczne pary łącznie',
      '0',
      (r) => sum(r, 'identical'),
      (r) => sum(r, 'identical') === 0,
    );
    metric(
      'Średni Jaccard (ważony parami)',
      '<0,80 na seed',
      avgJ,
      (r) => max(r, 'jaccard') < 0.8,
    );
    metric(
      'Najdłuższa przerwa (min)',
      '≤5',
      (r) => max(r, 'gapMin'),
      (r) => max(r, 'gapMin') <= 5,
    );
    metric(
      'Najdłuższa seria mutatorów',
      '≤6',
      (r) => max(r, 'maxStreak'),
      (r) => max(r, 'maxStreak') <= 6,
    );
    metric('Różne mutatory (minimum na seed)', 'opis', (r) =>
      Math.min(...r.map((x) => x.mutators)),
    );
    metric('Powroty kombinacji łącznie', 'opis', (r) => sum(r, 'repeats'));
    metric('Oferty z powtórką (%)', 'opis', repeatPct);
    metric('Zmiany światła łącznie', 'opis', (r) => sum(r, 'lightChanges'));
    lines.push(
      '',
      `**Bramka ilościowa F6: ${passed ? '✓' : '✗'}.** Jedna arena z arena.json. Liczba zmian motywu, układu osłon i pogody między falami wynosi 0. Zmiany jasności wynikają z włączenia lub wyłączenia mutatora Ciemność. Stała geometria pozostaje ryzykiem powtarzalności.`,
      '',
      'Co trzy fale freeplay pobiera kolejny zestaw z przetasowanej puli. Wszystkie zestawy tej samej wielkości pojawiają się przed rozpoczęciem następnego cyklu. Rój dronów ze strzelcami co cztery fale rozdziela podobne składy i skraca przerwy bez nowości. Wariant odniesienia używa pierwotnego harmonogramu zachowanego przez profil tygodniowy.',
      '',
      '| Seed | Wariant | N | Identyczne | Jaccard | Przerwa (min) | Mutatory | Powroty | Seria | Oferty z powtórką | Światło |',
      '|---|---|---:|---:|---:|---:|---:|---:|---:|---|---:|',
    );
    for (const run of runs)
      for (const [key, r] of Object.entries(run))
        lines.push(
          `| ${r.seed} | ${key === 'before' ? 'przed' : 'po'} | ${r.waves} | ${r.identical} | ${r.jaccard.toFixed(3)} | ${r.gapMin.toFixed(2)} | ${r.mutators} | ${r.repeats} | ${r.maxStreak} | ${r.repeatedOffers}/${r.offers} (${((100 * r.repeatedOffers) / r.offers).toFixed(0)}%) | ${r.lightChanges} |`,
        );
    await writeFormatted('docs/balance-freeplay.md', lines.join('\n') + '\n');
    console.log(lines.slice(6, 17).join('\n'));
    if (!passed) process.exitCode = 1;
  },
);
