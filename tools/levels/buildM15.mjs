// `--level`: tylko geometria po zmianie kryjówki. Bez flagi nadpisuje też misję i fale (ręczne strojenie przepada).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { createServer } from 'vite';

const read = (file) =>
  JSON.parse(readFileSync('src/data/' + file + '.json', 'utf8'));
const id = 'm15-kamienna';
const completed = new Set(
  readdirSync('src/data/missions')
    .filter((f) => f.endsWith('.json') && f !== id + '.json')
    .map((f) => read('missions/' + f.slice(0, -5)))
    .filter((m) => m.number <= 14)
    .map((m) => m.id),
);
const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
});
let hub;
try {
  const { applyHubCampaign } = await server.ssrLoadModule(
    '/src/world/hubCampaign.ts',
  );
  hub = applyHubCampaign(read('hub/hideout'), completed);
} finally {
  await server.close();
}
const v = (x, y, z) => ({ x, y, z });
const floor = (x, z) => v(x, 0, z);
const pit = (x, z) => v(x, -1.6, z);
// Rozmiar bryły hubu jest już podany w osiach świata. Poziom obraca model i kolizję razem.
const without = (record, fields) =>
  Object.fromEntries(
    Object.entries(record).filter(([key]) => !fields.includes(key)),
  );
const blocks = hub.blocks.map(({ yaw, ...block }) => ({
  ...without(block, ['shape', 'interactive']),
  ...(yaw && {
    rotation: v(0, yaw, 0),
    size:
      Math.abs(Math.cos(yaw)) < 0.001
        ? v(block.size.z, block.size.y, block.size.x)
        : block.size,
  }),
  ...(block.material === 'met_ballast' && { walkable: true }),
}));
const station = { kind: 'box', position: v(0, 3, 0), size: v(100, 24, 80) };
const obj = (id) => ({ kind: 'objective', id });
const positions = {
  antresola: floor(-20, -8.5),
  odnoga: pit(44, -4),
  lacznosc: floor(14, 20),
  'skrzynia-1': floor(-12, -4.5),
  'skrzynia-2': floor(-7.5, -4.5),
  magazyn: floor(-22, -10),
  zastawka: floor(-4, -8),
  szyb: v(-15, 5.5, -11.6),
};
const spawn = floor(-4, -8);
const east = [pit(42, 2), pit(36, -2)],
  west = pit(-40, 2);
const block = (position, size, material) => ({ position, size, material });
const covers = [];
for (const x of [-32, -24, -16, -8, 0, 8, 16, 24, 32]) {
  for (const [z, y] of [
    [-7.4, 0],
    [8, 0],
    [1.8, -1.6],
  ]) {
    const model =
      z > 6 ? 'met_bench_station' : z < 0 ? 'met_sandbag_wall' : 'city_crates';
    covers.push({
      ...block(v(x, y + 0.48, z), v(1.65, 0.96, 0.72), 'metal'),
      model,
    });
  }
}
const encounter = (id, wave, spawnPoints, after, extra = {}) => ({
  id,
  wave,
  spawnPoints,
  zone: station,
  ...(after && { after: obj(after) }),
  ...extra,
});
const encounters = [
  encounter('wylom', 'm15Wylom', east, undefined, {
    untilObjective: 'antresola',
  }),
  encounter('kladka', 'm15Kladka', east, 'antresola', {
    untilObjective: 'lacznosc',
    hackerTarget: 'lacznosc',
    deployment: {
      sniper: [v(-6, 5.5, 0)],
      hacker: [floor(12.6, 13.2), floor(21, 18.5)],
      shielder: [east[1]],
    },
  }),
  encounter('ekstrakcja', 'm15Magazyn', east, 'lacznosc', {
    bossFor: 'magazyn',
    untilObjective: 'magazyn',
  }),
  encounter('napor', 'm15Zastawka', [east[0], west], 'magazyn', {
    repeatUntil: 'zastawka',
    deployment: { turret: [west] },
  }),
];
const checkpoint = (id, position, after) => ({
  id,
  position,
  yawDeg: 90,
  zone: station,
  ...(after && { after: obj(after) }),
});
const level = {
  staticBatching: true,
  id,
  name: 'Węzeł Kamienna',
  theme: hub.theme,
  type: 'combat',
  ambience: [
    { kind: 'rumble', position: { x: -20, y: 1, z: -8 }, radiusM: 19 },
    { kind: 'water', position: { x: 44, y: -1, z: -4 }, radiusM: 22 },
    { kind: 'radio', position: { x: 14, y: 1, z: 20 }, radiusM: 15 },
  ],
  playerSpawn: spawn,
  spawnPoints: east,
  blocks: [...blocks, ...covers],
  lights: [
    ...hub.lights,
    ...[-36, -18, 0, 18, 36].map((x) => ({
      position: v(x, 3, 5.4),
      color: '#ffae1a',
      range: 6,
      intensity: 2,
    })),
  ],
  decor: [
    ...hub.decor.map((piece) => without(piece, ['after', 'until'])),
    { model: 'city_door', position: floor(-22, -12.6) },
    { model: 'city_vent_grate', position: v(-15, 7.9, -11.6), scale: 2 },
  ],
  signs: hub.signs,
  decals: hub.decals,
  setPieces: hub.setPieces.map((piece) => without(piece, ['after', 'until'])),
  ambientFx: [
    ...hub.ambientFx,
    ...[-40, -38, 38, 40].map((x, i) => ({
      kind: i % 2 ? 'sparks' : 'steam',
      position: v(x, 1, 2.2),
      rate: 0.8,
    })),
  ],
  terminalMessage: {
    position: v(-15, 7.2, -12.8),
    text: 'WYJŚCIE',
    color: '#6dff4a',
    yawDeg: 0,
  },
  sections: [{ id: 'stacja', name: 'Węzeł Kamienna', zone: station }],
  encounters,
  objectivePositions: positions,
  objectiveOrder: Object.keys(positions),
  floodFinale: {
    objective: 'zastawka',
    // Kulminacja: woda dochodzi pod krawędź peronu; w kryjówce po misji pompy trzymają ją niżej.
    surfaceY: -0.12,
    position: pit(0, 0),
    size: { x: 92, z: 12 },
  },
  gates: [
    {
      id: 'krata',
      block: block(v(-15, 6.7, -12.65), v(1.7, 2.4, 0.15), 'metal'),
      after: obj('zastawka'),
    },
  ],
  checkpoints: [
    checkpoint('start', spawn),
    checkpoint('lacznosc', spawn, 'antresola'),
    checkpoint('magazyn', positions.lacznosc, 'lacznosc'),
    checkpoint('zastawka', positions.magazyn, 'magazyn'),
  ],
};
const interact = (id, label, holdS, unlockAfter) => ({
  id,
  label,
  kind: 'interact',
  prop: id === 'odnoga' ? 'charge' : 'toolbox',
  optional: true,
  position: positions[id],
  holdS,
  unlockAfter,
});
const defend = (id, label, durationS, radiusM, progressLabel, pausedLabel) => ({
  id,
  label,
  kind: 'defend',
  durationS,
  radiusM,
  position: positions[id],
  progressLabel,
  pausedLabel,
});
const scenario = readFileSync(
  'docs/fabula/misje/misja-15-kamienna.md',
  'utf8',
).split('## Dialogi')[1];
const dialogue = (start, end) =>
  [
    ...scenario
      .split(start)[1]
      .split(end)[0]
      .matchAll(/^\*\*(Bajt|Szron|Mira|Ida|Wolan|Tomasz):\*\* (.+)$/gm),
  ].map(([, speaker, text]) => ({
    speaker: speaker.toLowerCase(),
    text: text.trim().split(' *(')[0],
  }));
const spoken = dialogue('### W trakcie', '### Po misji');
const radio = (trigger, a, b) => ({ trigger, lines: spoken.slice(a, b) });
const objectives = [
  defend(
    'antresola',
    'Osłaniaj schody antresoli',
    75,
    18,
    'Ewakuacja kamertonów',
    'EWAKUACJA WSTRZYMANA — wróć pod schody',
  ),
  interact('odnoga', 'Zawal boczną odnogę', 3, []),
  defend(
    'lacznosc',
    'Osłaniaj terminal Bajta',
    35,
    4,
    'Czyszczenie terminala',
    'CZYSZCZENIE WSTRZYMANE — wróć do terminalu',
  ),
  interact('skrzynia-1', 'Zabezpiecz pierwszą skrzynię', 2, ['antresola']),
  interact('skrzynia-2', 'Zabezpiecz drugą skrzynię', 2, ['antresola']),
  {
    id: 'magazyn',
    label: 'Powstrzymaj oddział ekstrakcyjny',
    kind: 'killBoss',
    timeoutS: 60,
  },
  { id: 'zastawka', label: 'Wytrzymaj do otwarcia zastawki', kind: 'killBoss' },
  {
    id: 'szyb',
    label: 'Wejdź do szybu',
    kind: 'exit',
    position: positions.szyb,
    holdS: 1,
    unlockAfter: ['zastawka'],
  },
];
const mission = {
  id,
  level: id,
  number: 15,
  act: 3,
  sectorId: 'kurogane',
  title: 'Kamienna',
  summary: 'Osłoń ewakuację stacji Kamienna i wycofaj się górnym szybem.',
  requires: ['m14-palacz'],
  layers: 4,
  enemies: [
    'assaulter',
    'gunner',
    'sniper',
    'drone',
    'hacker',
    'shielder',
    'executor',
    'turret',
  ],
  fixedNodes: [
    {
      layer: 4,
      type: 'combat',
      roomId: 'combatCorridor',
      objectives: Object.keys(positions),
      final: true,
    },
  ],
  objectives,
  briefing: dialogue('### Odprawa', '### W trakcie'),
  debrief: dialogue('### Po misji', '## Nagrody'),
  radio: [
    radio('encounter:wylom:started', 0, 2),
    radio('objective:antresola:done', 2, 3),
    radio('encounter:kladka:started', 3, 5),
    {
      trigger: 'terminal:half',
      lines: [{ speaker: 'bajt', text: 'Siedzą mi na kablu! Zdejmij ich!' }],
    },
    radio('objective:lacznosc:done', 5, 6),
    radio('encounter:ekstrakcja:started', 6, 7),
    radio('objective:magazyn:progress:12', 7, 8),
    radio('objective:magazyn:progress:30', 8, 9),
    radio('objective:magazyn:progress:55', 9, 10),
    radio('objective:magazyn:progress:80', 10, 11),
    radio('objective:magazyn:done', 11, 12),
    radio('countdown:zastawka:started', 12, 14),
    radio('countdown:zastawka:60', 14, 16),
    radio('countdown:zastawka:30', 16, 20),
    {
      trigger: 'countdown:zastawka:10',
      lines: [spoken[22], spoken[20]],
    },
    radio('objective:zastawka:done', 21, 22),
  ],
  hints: [
    {
      id: 'tablica',
      trigger: 'enterSection:stacja',
      text: 'Stalowa tablica na peronie osłoni cię przed ogniem z torów.',
    },
    {
      id: 'woda',
      trigger: 'countdown:zastawka:10',
      text: 'Wyjdź z niecki na peron, zanim woda zaleje tory.',
    },
  ],
  countdown: {
    id: 'zastawka',
    label: 'Otwarcie zastawki',
    limitS: 72,
    warnAtS: [60, 30, 10],
    startOn: 'objective:magazyn:done',
    stopOn: 'zastawka',
    completeOnExpiry: 'zastawka',
  },
  bonuses: objectives
    .filter((o) => o.optional)
    .map((o) => ({
      kind: 'objectiveDone',
      id: o.id,
      label: o.label,
      objective: o.id,
      until: o.id === 'odnoga' ? 'antresola' : 'lacznosc',
      reward: o.id === 'odnoga' ? { cores: 1 } : { data: 10 },
    })),
  rewards: { firstClear: { data: 155, cores: 2 } },
};
const files = new Map([
  ['levels/' + id, level],
  ['missions/' + id, mission],
]);
const groups = (entries) =>
  Object.entries(entries).map(([enemy, count]) => ({ enemy, count }));
const turns = [
  [
    { assaulter: 1, gunner: 1, drone: 1 },
    { assaulter: 1, drone: 1 },
  ],
  [{ sniper: 1, hacker: 2, shielder: 1 }],
  [{ executor: 1, shielder: 2, drone: 1 }],
  [
    { turret: 1, assaulter: 1, gunner: 1, shielder: 1 },
    { assaulter: 1, gunner: 1, shielder: 1 },
  ],
];
for (const [i, e] of encounters.entries())
  files.set('waves/' + e.wave, {
    id: e.wave,
    firstBreakS: 0,
    breakS: 2,
    maxAlive: [3, 4, 4, 3][i],
    minSpawnDistance: 0,
    spawnPoints: e.spawnPoints,
    waves: turns[i].map((turn) => ({
      spawnIntervalS: 1.3,
      groups: groups(turn),
    })),
  });
for (const [path, data] of files) {
  if (process.argv.includes('--level') && !path.startsWith('levels/')) continue;
  writeFileSync(
    'src/data/' + path + '.json',
    await format(JSON.stringify(data), { parser: 'json' }),
  );
}
console.log({
  copied: blocks.length,
  cover: covers.length,
  lights: level.lights.length,
  decor: level.decor.length,
  setPieces: level.setPieces.length,
});
