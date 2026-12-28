// `--level`: tylko geometria po zmianie kryjówki. Bez flagi nadpisuje też misję i fale (ręczne strojenie przepada).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { createServer } from 'vite';
import {
  CELL,
  CELL_DOOR,
  DOLNA_GATE,
  DOLNA_SHAFT,
  DOLNA_WINDOWS,
  FORGE,
  LOCK,
} from '../hub/kamienna/_shell.mjs';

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
/** Wagon Tea jest w czasie obławy zamknięty: ta sama pełna bryła co pozostałe składy. */
const HOME = { x: [-14, -0.5], y: [-1.3, 2.3], z: [3.1, 5.9] };
const inHome = ({ position: p, size: s }) =>
  ['x', 'y', 'z'].every(
    (a) =>
      p[a] - s[a] / 2 > HOME[a][0] - 0.01 &&
      p[a] + s[a] / 2 < HOME[a][1] + 0.01,
  );
const homeShell = (() => {
  const round = (n) => Math.round(n * 1000) / 1000;
  const span = (a) => round(HOME[a][1] - HOME[a][0]);
  const mid = (a) => round((HOME[a][0] + HOME[a][1]) / 2);
  return {
    size: v(span('x'), span('y'), span('z')),
    position: v(mid('x'), mid('y'), mid('z')),
    material: 'metal',
    visible: false,
  };
})();
const atHome = ({ position: p }) =>
  p.x > HOME.x[0] && p.x < HOME.x[1] && p.y < 1.9 && p.z > 3.1 && p.z < 5.9;
/** Czerpnia Seweryna jest w czasie obławy zaryglowana od środka: płyta za kotarą, wnętrza nie widać. */
const inCell = ({ position: p }) =>
  p.x > CELL.x0 - 0.1 &&
  p.x < CELL.x1 + 0.1 &&
  p.z > CELL.z0 - 0.1 &&
  p.z < CELL.z1 + 0.1;
const cellPlate = {
  size: v(0.12, CELL_DOOR.top, CELL_DOOR.z1 - CELL_DOOR.z0),
  position: v(
    CELL.x1 + 0.3,
    CELL_DOOR.top / 2,
    (CELL_DOOR.z0 + CELL_DOOR.z1) / 2,
  ),
  material: 'kz_patch_plate',
};
/**
 * Kamienna Dolna przeczekuje obławę za zaspawaną bramą: ludzi i sprzętu nie widać, a przejścia zamykają
 * płyty w tych samych otworach.
 */
const inDolna = ({ position: p }) =>
  (p.x < -33.6 && p.z > FORGE.z1 + 0.3) ||
  // Schody kurierów; niżej biegną pod czerpnią Seweryna, która zostaje w poziomie.
  (p.x > -33.5 &&
    p.x < -28.9 &&
    p.z > LOCK.z1 + 0.35 &&
    (p.z < CELL.z0 - 0.5 ? true : p.y < -1.9)) ||
  (p.x < -20.5 && p.z > 21.3);
const outside = (list) => list.filter((piece) => !inDolna(piece));
const dolnaPlates = [
  // Dwa skrzydła na zakładkę i belka, którą zaparto bramę.
  ...[-1, 1].map((s) => ({
    size: v(DOLNA_GATE.half + 0.1, DOLNA_GATE.top + 0.1, 0.14),
    position: v(
      DOLNA_GATE.x + (s * (DOLNA_GATE.half - 0.05)) / 2,
      (DOLNA_GATE.top + 0.1) / 2,
      FORGE.z1 + (s < 0 ? 0.12 : 0.2),
    ),
    material: 'kz_patch_plate',
  })),
  {
    size: v(DOLNA_GATE.half * 2 - 0.1, 0.24, 0.1),
    position: v(DOLNA_GATE.x, 1.35, FORGE.z1 + 0.03),
    material: 'hivis',
  },
  ...DOLNA_WINDOWS.x.map((x) => ({
    size: v(DOLNA_WINDOWS.w, DOLNA_WINDOWS.y1 - DOLNA_WINDOWS.y0, 0.14),
    position: v(x, (DOLNA_WINDOWS.y0 + DOLNA_WINDOWS.y1) / 2, FORGE.z1 + 0.15),
    material: 'kz_patch_plate',
  })),
  {
    size: v(DOLNA_SHAFT.x1 - DOLNA_SHAFT.x0, DOLNA_SHAFT.top, 0.14),
    position: v(
      (DOLNA_SHAFT.x0 + DOLNA_SHAFT.x1) / 2,
      DOLNA_SHAFT.top / 2,
      LOCK.z1 + 0.15,
    ),
    material: 'kz_patch_plate',
  },
];
/** Posłanie i pacynki na antresoli zasłaniały kratę szybu, którym wychodzi się z węzła. */
const atShaft = ({ model, visible, position: p }) =>
  ([
    'kz_bunk',
    'kz_bunk_curtain',
    'kz_puppets',
    'kz_vent_window_violet',
  ].includes(model) ||
    visible === false) &&
  p.x > 19.5 &&
  p.x < 22.5 &&
  p.y > 5 &&
  p.y < 7.5 &&
  p.z > -13 &&
  p.z < -11;
const hubDecor = outside(hub.decor).flatMap((piece) =>
  piece.model === 'kz_home_wagon'
    ? [{ ...piece, model: 'kz_wagon' }]
    : atShaft(piece) ||
        inCell(piece) ||
        (atHome(piece) && piece.position.y > -0.5)
      ? []
      : [piece],
);
const blocks = [
  ...outside(hub.blocks).filter((b) => !inHome(b) && !atShaft(b)),
  homeShell,
].map(({ yaw, ...block }) => ({
  ...without(block, ['shape', 'interactive', 'walkable']),
  ...(block.walkable &&
    block.model !== 'kz_platform_edge' && { walkable: true }),
  ...(yaw && {
    rotation: v(0, yaw, 0),
    size:
      Math.abs(Math.cos(yaw)) < 0.001
        ? v(block.size.z, block.size.y, block.size.x)
        : block.size,
  }),
  ...(block.material === 'met_ballast' && { walkable: true }),
}));
const station = { kind: 'box', position: v(0, 3, 0), size: v(110, 24, 80) };
const obj = (id) => ({ kind: 'objective', id });
const positions = {
  antresola: floor(-6.6, -9.2),
  odnoga: pit(25.8, 1.4),
  lacznosc: floor(6.4, 18.4),
  'skrzynia-1': floor(-43.5, -3.6),
  'skrzynia-2': floor(-37.6, 1.6),
  magazyn: floor(18.4, -10.4),
  zastawka: floor(-2, -8.8),
  szyb: v(21.6, 5.5, -11.7),
};
const spawn = floor(-2, -8.8);
const east = [pit(32.6, 1.6), pit(32.6, -1.4)],
  west = pit(-20.5, 0);
const block = (position, size, material) => ({ position, size, material });
/** Miejsca na osłony: krawędzie peronów, środek podłóg i dno kanału. Zajęte przez wystrój odpadają. */
const spots = [];
for (const x of [-22, -16, -8.6, -0.4, 8, 16, 24])
  spots.push(
    [x, 0, -8.6, 'met_sandbag_wall'],
    [x, 0, 8.7, 'met_bench_station'],
  );
for (const x of [-17, -8, 1, 10, 18])
  spots.push([x, -1.6, x % 2 ? 1.6 : -1.4, 'city_crates']);
const SIZE = v(1.65, 0.96, 0.72);
const overlaps = (x, y, z) =>
  blocks.some(
    ({ position: p, size, rotation }) =>
      !rotation &&
      Math.abs(p.x - x) < (size.x + SIZE.x) / 2 + 0.35 &&
      Math.abs(p.z - z) < (size.z + SIZE.z) / 2 + 0.35 &&
      p.y + size.y / 2 > y + 0.05 &&
      p.y - size.y / 2 < y + 1.8,
  );
const clear = (x, z) =>
  Object.values(positions).every((p) => Math.hypot(p.x - x, p.z - z) > 2.4);
const covers = spots
  .filter(([x, y, z]) => !overlaps(x, y, z) && clear(x, z))
  .map(([x, y, z, model]) => ({
    ...block(v(x, y + 0.48, z), SIZE, 'metal'),
    model,
  }));
const encounter = (id, wave, spawnPoints, after, extra = {}) => ({
  id,
  wave,
  spawnPoints,
  zone: station,
  ...(after && { after: obj(after) }),
  ...extra,
});
const encounters = [
  encounter('wylom', 'm15Wylom', [...east, west], undefined, {
    untilObjective: 'antresola',
  }),
  encounter('kladka', 'm15Kladka', [...east, west], 'antresola', {
    untilObjective: 'lacznosc',
    hackerTarget: 'lacznosc',
    deployment: {
      // Gra bierze pierwsze stanowisko poza kadrem gracza.
      sniper: [v(6, 5.5, 1), v(20, 5.5, -9.5), v(9, 5.5, 12)],
      // Każde ma czystą linię strzału do terminala.
      hacker: [
        floor(1.4, 12.3),
        floor(2.6, 12.6),
        // Wewnątrz łączności: ze stacji nie widać, jak wchodzą.
        floor(2.5, 15.5),
        floor(8.5, 19.5),
      ],
      shielder: [east[1], west],
    },
  }),
  encounter('ekstrakcja', 'm15Magazyn', [...east, west], 'lacznosc', {
    bossFor: 'magazyn',
    untilObjective: 'magazyn',
  }),
  encounter('napor', 'm15Zastawka', [...east, west], 'magazyn', {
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
  // Kryjówka jest przytulnie ciemna; w walce trzeba widzieć wroga i krawędzie peronów.
  weather: 'stationSiege',
  ambience: [
    { kind: 'rumble', position: { x: -20, y: 1, z: -8 }, radiusM: 19 },
    { kind: 'water', position: { x: 30, y: -1, z: 0 }, radiusM: 22 },
    { kind: 'radio', position: { x: 5, y: 1, z: 18 }, radiusM: 15 },
  ],
  playerSpawn: spawn,
  spawnPoints: east,
  blocks: [...blocks, cellPlate, ...dolnaPlates, ...covers],
  lights: [
    ...outside(hub.lights)
      .filter((light) => !inCell(light))
      .map((light) => ({
        ...light,
        intensity: Math.round(light.intensity * 160) / 100,
      })),
    ...[-22, -11, 0, 11, 22].map((x) => ({
      position: v(x, 3, 7.6),
      color: '#ffae1a',
      range: 6,
      intensity: 2,
    })),
  ],
  decor: [
    ...hubDecor.map((piece) => without(piece, ['after', 'until'])),
    // W kryjówce trójnogi obraca `HubTurnstilesView`; tu stoją zablokowane.
    ...hubDecor
      .filter(({ model }) => model === 'kz_entry_pedestal')
      .map(({ position: p }) => ({
        model: 'kz_entry_rotor',
        position: v(p.x, 0.423, Math.round((p.z + 0.17) * 1e3) / 1e3),
      })),
    { model: 'city_vent_grate', position: v(21.6, 7.9, -12.8), scale: 2 },
  ],
  signs: outside(hub.signs),
  decals: outside(hub.decals),
  setPieces: outside(hub.setPieces)
    .filter((piece) => !inCell(piece))
    .map((piece) => without(piece, ['after', 'until'])),
  ambientFx: [
    ...outside(hub.ambientFx),
    ...[-22, -18, 27, 29].map((x, i) => ({
      kind: i % 2 ? 'sparks' : 'steam',
      position: v(x, 0.6, 2.2),
      rate: 0.8,
    })),
  ],
  terminalMessage: {
    position: v(21.6, 8.6, -12.7),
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
    position: pit(3, 0),
    size: { x: 62, z: 12 },
  },
  gates: [
    {
      id: 'krata',
      block: block(v(21.6, 6.7, -12.6), v(1.7, 2.4, 0.15), 'metal'),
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
      reward: o.id === 'odnoga' ? { data: 10 } : { data: 10 },
    })),
  rewards: { firstClear: { data: 175 } },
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
