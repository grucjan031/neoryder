import { readFile } from 'node:fs/promises';

const groupBy = (items, key) => {
  const groups = new Map();
  for (const item of items) {
    const k = key(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(item);
  }
  return groups;
};
const mean = (items, value) =>
  items.length ? items.reduce((s, x) => s + value(x), 0) / items.length : 0;
const top = (items, value, q = 0.95) => {
  const sorted = items.map(value).sort((a, b) => a - b);
  return (
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0
  );
};
const pct = (x) => `${Math.round(x * 100)}%`;
const num = (x, digits = 0) => x.toFixed(digits).replace('.', ',');
const table = (head, rows) =>
  [
    `| ${head.join(' | ')} |`,
    `|${head.map((_, i) => (i ? '--:' : ':--')).join('|')}|`,
    ...rows.map((row) => `| ${row.join(' | ')} |`),
  ].join('\n');

const PATHS = { resonance: 'Rezonans', gunner: 'Strzelec', blade: 'Ostrze' };
const SKILLS = { average: 'średni', good: 'dobry' };
const SECTORS = { kurogane: 'Kurogane', bulwar: 'Bulwar' };

export async function loadResults(file) {
  const text = await readFile(file, 'utf8');
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

/** Tabele Markdown z surowych wyników `runFight`. */
export function summarize(runs) {
  const setups = [
    ...new Map(runs.map((r) => [`${r.level}/${r.threat}`, r])).values(),
  ];
  const at = (s) => (r) => r.level === s.level && r.threat === s.threat;
  const fights = runs.flatMap((r) =>
    r.rooms.map((room) => ({ ...room, run: r })),
  );
  const plain = fights.filter((f) => f.type !== 'boss');
  const bosses = fights.filter((f) => f.type === 'boss');
  const label = (s) => `${s.level} / Z${s.threat}`;
  const columns = Object.keys(PATHS).flatMap((path) =>
    Object.keys(SKILLS).map((skill) => ({ path, skill })),
  );
  const out = [];
  const section = (title, text) => out.push(`### ${title}\n\n${text}`);

  section(
    'Wygrane runy i pokój, do którego dochodzi bot',
    table(
      [
        'Poziom / zagrożenie',
        ...columns.map((c) => `${PATHS[c.path]}, ${SKILLS[c.skill]}`),
      ],
      setups.map((s) => [
        label(s),
        ...columns.map((c) => {
          const cell = runs.filter(
            (r) => at(s)(r) && r.path === c.path && r.skill === c.skill,
          );
          return cell.length
            ? `${pct(mean(cell, (r) => +(r.outcome === 'victory')))} (${num(
                mean(cell, (r) => r.layer),
                1,
              )})`
            : '–';
        }),
      ]),
    ),
  );
  section(
    'Przebieg zwykłych i elitarnych pokoi',
    table(
      [
        'Poziom / zagrożenie',
        'Bot',
        'Czas pokoju [s]',
        'Czas fali [s]',
        'Obrażenia na pokój [% zdrowia]',
        'Najgorsza sekunda, 95. centyl [% zdrowia]',
        'Wrogowie w pokoju',
        'Naraz: średnio / szczyt',
        'Czas bez kontaktu',
        'Najdłuższy przestój, 95. centyl [s]',
        'Trafienia bez sygnału na pokój',
      ],
      setups.flatMap((s) =>
        Object.keys(SKILLS).flatMap((skill) => {
          const set = plain.filter(
            (f) => at(s)(f.run) && f.run.skill === skill,
          );
          if (!set.length) return [];
          const time = set.reduce((sum, f) => sum + f.timeS, 0);
          const waves = set.flatMap((f) => f.waves);
          return [
            [
              label(s),
              SKILLS[skill],
              num(mean(set, (f) => f.timeS)),
              num(mean(waves, (w) => w)),
              num(mean(set, (f) => (f.damage / f.maxHp) * 100)),
              num(top(set, (f) => (f.burst / f.maxHp) * 100)),
              num(
                mean(set, (f) => f.enemies),
                1,
              ),
              `${num(
                mean(set, (f) => f.aliveMean),
                1,
              )} / ${num(
                mean(set, (f) => f.aliveMax),
                1,
              )}`,
              pct(set.reduce((sum, f) => sum + f.lonelyS, 0) / time),
              num(top(set, (f) => f.lonelyMaxS)),
              num(
                mean(set, (f) =>
                  Object.values(f.blind).reduce((a, b) => a + b, 0),
                ),
                2,
              ),
            ],
          ];
        }),
      ),
    ),
  );
  section(
    'Ścieżki: obrażenia na pokój [% zdrowia] i czas pokoju [s]',
    table(
      [
        'Poziom / zagrożenie',
        ...columns.map((c) => `${PATHS[c.path]}, ${SKILLS[c.skill]}`),
      ],
      setups.map((s) => [
        label(s),
        ...columns.map((c) => {
          const set = plain.filter(
            (f) =>
              at(s)(f.run) && f.run.path === c.path && f.run.skill === c.skill,
          );
          return set.length
            ? `${num(mean(set, (f) => (f.damage / f.maxHp) * 100))} / ${num(mean(set, (f) => f.timeS))}`
            : '–';
        }),
      ]),
    ),
  );
  section(
    'Sektory: wygrane, obrażenia na pokój i czas pokoju',
    table(
      [
        'Sektor',
        'Bot',
        'Wygrane',
        'Obrażenia na pokój [% zdrowia]',
        'Czas pokoju [s]',
        'Bez kontaktu',
      ],
      Object.keys(SECTORS).flatMap((sector) =>
        Object.keys(SKILLS).flatMap((skill) => {
          const mine = runs.filter(
            (r) => r.sector === sector && r.skill === skill,
          );
          if (!mine.length) return [];
          const set = plain.filter(
            (f) => f.run.sector === sector && f.run.skill === skill,
          );
          return [
            [
              SECTORS[sector],
              SKILLS[skill],
              pct(mean(mine, (r) => +(r.outcome === 'victory'))),
              num(mean(set, (f) => (f.damage / f.maxHp) * 100)),
              num(mean(set, (f) => f.timeS)),
              pct(mean(set, (f) => f.lonelyS / Math.max(1, f.timeS))),
            ],
          ];
        }),
      ),
    ),
  );
  section(
    'Bossowie',
    table(
      [
        'Boss',
        'Bot',
        'Walki',
        'Wygrane',
        'Czas [s]',
        'Obrażenia [% zdrowia]',
        'Największy cios [% zdrowia]',
        'Najgorsza sekunda [% zdrowia]',
      ],
      [...groupBy(bosses, (f) => f.room)]
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .flatMap(([room, set]) =>
          Object.keys(SKILLS).flatMap((skill) => {
            const mine = set.filter((f) => f.run.skill === skill);
            return mine.length
              ? [
                  [
                    room,
                    SKILLS[skill],
                    mine.length,
                    pct(mean(mine, (f) => +(f.outcome === 'cleared'))),
                    num(mean(mine, (f) => f.timeS)),
                    num(mean(mine, (f) => (f.damage / f.maxHp) * 100)),
                    num(
                      Math.max(...mine.map((f) => (f.maxHit / f.maxHp) * 100)),
                    ),
                    num(top(mine, (f) => (f.burst / f.maxHp) * 100)),
                  ],
                ]
              : [];
          }),
        ),
    ),
  );
  section(
    'Boss wg poziomu: wygrane walki i czas [s]',
    table(
      [
        'Poziom / zagrożenie',
        ...columns.map((c) => `${PATHS[c.path]}, ${SKILLS[c.skill]}`),
      ],
      setups.map((s) => [
        label(s),
        ...columns.map((c) => {
          const set = bosses.filter(
            (f) =>
              at(s)(f.run) && f.run.path === c.path && f.run.skill === c.skill,
          );
          return set.length
            ? `${pct(mean(set, (f) => +(f.outcome === 'cleared')))} / ${num(mean(set, (f) => f.timeS))}`
            : '–';
        }),
      ]),
    ),
  );
  const levels = [...new Set(runs.map((r) => r.level))].sort((a, b) => a - b);
  const defs = [...new Set(fights.flatMap((f) => Object.keys(f.kills)))].sort();
  section(
    'Czas zabicia wroga od pierwszego trafienia [s]: Rezonans / Strzelec / Ostrze',
    table(
      ['Wróg', ...levels.map((l) => `poziom ${l}`)],
      defs.map((def) => [
        def,
        ...levels.map((level) =>
          Object.keys(PATHS)
            .map((path) => {
              const [sum, count] = fights
                .filter(
                  (f) =>
                    f.run.level === level &&
                    f.run.path === path &&
                    f.kills[def],
                )
                .reduce(
                  ([s, n], f) => [s + f.kills[def][0], n + f.kills[def][1]],
                  [0, 0],
                );
              return count ? num(sum / count, 1) : '–';
            })
            .join(' / '),
        ),
      ]),
    ),
  );
  const damage = {};
  for (const f of fights)
    for (const [def, amount] of Object.entries(f.damageBy))
      damage[def] = (damage[def] ?? 0) + amount;
  const total = Object.values(damage).reduce((a, b) => a + b, 0) || 1;
  section(
    'Kto zadaje obrażenia',
    Object.entries(damage)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([def, amount]) => `${def} ${pct(amount / total)}`)
      .join(', ') + '.',
  );
  const idle = fights.flatMap((f) =>
    f.idle.map((i) => ({ ...i, room: f.room })),
  );
  section(
    'Postoje wrogów bez wzroku i ataku dłuższe niż 6 s',
    `Łącznie ${idle.length} na ${fights.length} walk, najdłuższe:\n\n` +
      table(
        ['Pokój', 'Wróg', 'Stan', 'Czas [s]', 'Odległość [m]'],
        idle
          .sort((a, b) => b.seconds - a.seconds)
          .slice(0, 12)
          .map((i) => [
            i.room,
            i.def,
            i.state,
            num(i.seconds),
            num(i.distance),
          ]),
      ),
  );
  section(
    'Pokoje z największym udziałem czasu bez kontaktu',
    table(
      [
        'Pokój',
        'Walki',
        'Bez kontaktu',
        'Czas [s]',
        'Wrogowie',
        'Krok symulacji: średnio / 95. centyl średnich [ms]',
      ],
      [...groupBy(plain, (f) => f.room)]
        .map(([room, set]) => [
          room,
          set.length,
          mean(set, (f) => f.lonelyS / Math.max(1, f.timeS)),
          mean(set, (f) => f.timeS),
          mean(set, (f) => f.enemies),
          `${num(
            mean(set, (f) => f.stepMs),
            2,
          )} / ${num(
            top(set, (f) => f.stepMs),
            2,
          )}`,
        ])
        .sort((a, b) => b[2] - a[2])
        .slice(0, 12)
        .map((r) => [r[0], r[1], pct(r[2]), num(r[3]), num(r[4], 1), r[5]]),
    ),
  );
  const failed = runs.filter((r) => r.error);
  if (failed.length)
    section(
      'Runy przerwane',
      failed
        .map(
          (r) =>
            `- ${r.sector}, poziom ${r.level}, ${r.path}, ${r.skill}, ${r.seed}: ${r.error.split('\n')[0]}`,
        )
        .join('\n'),
    );
  return out.join('\n\n') + '\n';
}
