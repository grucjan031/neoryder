import { describe, expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import { auditMaps } from '../../tools/levels/mapAuditCatalog';
import { auditMap, type AuditMapData } from '../../src/world/mapAudit';
import type { Rule } from '../../src/world/mapAuditRules';
import type { ModelCosts } from '../../src/world/mapAuditLayout';
const p = (x = 0, y = 0, z = 0) => ({ x, y, z });
const box = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) => ({ position: p(x, y, z), size: p(w, h, d) });
const floor = { ...box(0, -0.5, 0, 12, 1, 12), walkable: true, edge: 'open' };
const wall = box(0, 1, -3, 6, 2, 0.4);
const car = { model: 'city_car', position: p() };
const base: AuditMapData = { id: 'fixture', playerSpawn: p(), blocks: [floor] };
const ramp = {
  ...box(0, 2, 0, 8, 0.2, 2),
  rotation: p(0, 0, 0.3),
  walkable: true,
};
const gap = box(0, 1, 1.5, 6, 2, 0.6);
const raised = { ...box(0, 3.5, 0, 6, 1, 6), walkable: true };
const light = { position: p(0, 2, -3), intensity: 12, range: 10 };
const panel = { text: 'Wejście', position: p(), size: { w: 1, h: 1 }, yaw: 0 };
const enemy = p(0, 0, -2);
const proxy = { ...box(0, 0.7, 0, 4, 1.4, 2), visible: false };
const modelScene = { decor: [car] };
const cost: ModelCosts = { city_car: { triangles: 1_000_001, draws: 651 } };
type Example = [
  Rule,
  Partial<AuditMapData>,
  Partial<AuditMapData>,
  ModelCosts?,
];
const cases: Example[] = [
  [
    'lowHeadroom',
    { blocks: [floor, box(0, 1.7, 0, 2, 0.2, 3)] },
    { blocks: [floor, box(0, 2.5, 0, 2, 0.2, 3)] },
  ],
  [
    'narrowPassage',
    { blocks: [floor, gap, { ...gap, position: p(0, 1, 0.3) }] },
    { blocks: [floor, gap, { ...gap, position: p(0, 1, -2) }] },
  ],
  [
    'stairsUnderpass',
    { blocks: [floor, ramp] },
    { blocks: [floor, { ...ramp, underpass: true }] },
  ],
  ['stairsNoLanding', { blocks: [floor, ramp] }, { blocks: [floor] }],
  [
    'unreachable',
    { checkpoints: [{ position: p(20) }] },
    { checkpoints: [{ position: p(2) }] },
  ],
  [
    'oneWayPit',
    {
      playerSpawn: p(0, 4, 0),
      blocks: [raised, { ...floor, position: p(0, -0.5, 0) }],
    },
    { blocks: [floor] },
  ],
  [
    'fallOff',
    { blocks: [raised], playerSpawn: p(1.8, 4) },
    { blocks: [{ ...raised, edge: 'open' }], playerSpawn: p(0, 4) },
  ],
  [
    'modelInWall',
    { ...modelScene, blocks: [floor, box(0, 1, 0, 4, 2, 2)] },
    { ...modelScene, blocks: [floor, wall] },
  ],
  ['modelFloating', { decor: [{ ...car, position: p(0, 3) }] }, modelScene],
  ['modelSunk', { decor: [{ ...car, position: p(0, -0.5) }] }, modelScene],
  [
    'modelInModel',
    { decor: [car, car] },
    { decor: [car, { ...car, position: p(5) }] },
  ],
  [
    'collisionWithoutMesh',
    { blocks: [floor, proxy] },
    { blocks: [floor, { ...proxy, reason: 'granica' }] },
  ],
  [
    'noCollisionLargeProp',
    modelScene,
    { ...modelScene, blocks: [floor, proxy] },
  ],
  [
    'blockingTheRoute',
    { ...modelScene, blocks: [floor, { ...gap, position: p(0, 1, 1.65) }] },
    { ...modelScene, blocks: [floor, wall] },
  ],
  [
    'lampWithoutFixture',
    { lights: [{ position: p(0, 3) }] },
    { blocks: [floor, wall], lights: [light] },
  ],
  [
    'decalFloating',
    { decals: [{ ...panel, position: p(0, 1) }] },
    { decals: [panel] },
  ],
  [
    'signFacingWall',
    { signs: [{ ...panel, position: p(0, 1, -3.4) }], blocks: [floor, wall] },
    { signs: [{ ...panel, position: p(0, 1, -2.7) }], blocks: [floor, wall] },
  ],
  [
    'doorToWall',
    { doors: [{ ...wall, position: p(0, 1, 9) }] },
    { doors: [wall] },
  ],
  [
    'zFighting',
    { blocks: [floor, { ...wall, material: 'a' }, { ...wall, material: 'b' }] },
    { blocks: [floor, { ...wall, material: 'a' }, { ...wall, material: 'a' }] },
  ],
  [
    'forbiddenColor',
    { displayPanels: [{ position: p(), color: '#ff0010' }] },
    { displayPanels: [{ position: p(), color: '#ffae1a' }] },
  ],
  [
    'lightBudget',
    { lights: Array.from({ length: 9 }, () => light) },
    { lights: [light] },
  ],
  [
    'darkCombatZone',
    { spawnPoints: [enemy] },
    { spawnPoints: [enemy], lights: [light] },
  ],
  ['drawBudget', modelScene, {}, cost],
  ['triangleBudget', modelScene, {}, cost],
  [
    'noCover',
    { spawnPoints: [enemy] },
    { spawnPoints: [enemy], blocks: [floor, wall] },
  ],
  [
    'spawnTooClose',
    { spawnPoints: [enemy], minSpawnDistance: 3 },
    { spawnPoints: [enemy], minSpawnDistance: 1 },
  ],
  ['spawnInView', { spawnPoints: [enemy] }, { spawnPoints: [p(0, 0, 2)] }],
  [
    'sniperNoLine',
    { spawnPoints: [{ ...enemy, kind: 'sniper' }] },
    { spawnPoints: [{ ...enemy, kind: 'sniper' }], blocks: [floor, wall] },
  ],
  [
    'objectiveNoMarker',
    { objectiveOrder: ['x'] },
    { objectiveOrder: ['x'], objectivePositions: { x: p() } },
  ],
];
it('model na bloku zachowuje wymiary GLB i ma własny kolider wyłączony z testu styku', () => {
  const a = {
    ...box(0, 3, 0, 1, 1, 1),
    model: 'city_car',
    modelYaw: Math.PI / 2,
  };
  const b = { ...a, position: p(0, 3, 0.7) };
  const run = (blocks: AuditMapData['blocks']) =>
    auditMap({ ...base, blocks: [floor, ...blocks] }, { full: true });
  expect(
    run([a]).some((f) => f.rule === 'modelFloating' && f.path === 'blocks[1]'),
  ).toBe(true);
  expect(run([a]).some((f) => f.rule === 'modelInWall')).toBe(false);
  expect(run([a, b]).some((f) => f.rule === 'modelInModel')).toBe(true);
  expect(
    run([{ ...a, position: p(0, 0.5, 0) }]).some(
      (f) => f.rule === 'modelFloating',
    ),
  ).toBe(false);
});
describe.each(cases)('%s', (rule, bad, good, costs) => {
  const run = (m: Partial<AuditMapData>) =>
    auditMap({ ...base, ...m }, { full: true, costs }).filter(
      (f) => f.rule === rule,
    );
  it('wykrywa usterkę i podaje komendę konsoli', () => {
    const f = run(bad)[0];
    expect(f).toBeDefined();
    if (f?.reproduce.view === 'clear')
      expect(f.reproduce.console.split(' ')).toHaveLength(6);
    else expect(f?.reproduce.console).toBe('');
    expect(f?.reproduce.url).toContain('?scene=map-walk&map=');
  });
  it('akceptuje wariant poprawny', () => expect(run(good)).toEqual([]));
});
const full = (m: Partial<AuditMapData>, rule: Rule, costs?: ModelCosts) =>
  auditMap({ ...base, ...m }, { full: true, costs }).filter(
    (f) => f.rule === rule,
  );
const pitMap = (depth: number) => ({
  ...base,
  playerSpawn: p(-4),
  blocks: [
    { ...box(-4, -0.5, 0, 8, 1, 16), walkable: true },
    { ...box(4, -depth - 0.5, 0, 8, 1, 16), walkable: true },
  ],
  checkpoints: [{ position: p(4, -depth) }],
  spawnPoints: [p(4, -depth)],
});
it('pozwala zeskoczyć do niecki 1,6 m i wrócić na peron przez stopień pośredni', () => {
  const map = pitMap(1.6);
  expect(full(map, 'unreachable')).toEqual([]);
  const withStep = {
    ...map,
    blocks: [
      ...map.blocks,
      { ...box(1.5, -1.2, 4, 3, 0.8, 4), walkable: true },
    ],
  };
  expect(full(withStep, 'oneWayPit')).toEqual([]);
  expect(
    full(
      {
        ...withStep,
        playerSpawn: p(4, -1.6),
        checkpoints: [{ position: p(-4) }],
      },
      'unreachable',
    ),
  ).toEqual([]);
});
it('zgłasza głęboką nieckę bez powrotu i uwzględnia wyjście po drugiej stronie', () => {
  const map = pitMap(6);
  expect(full(map, 'oneWayPit').some((f) => f.score >= 82)).toBe(true);
  // Schody od dna prowadzą wzdłuż bocznej ściany do chodnika połączonego z peronem.
  const steps = Array.from({ length: 20 }, (_, i) => ({
    ...box(7 - i * 2, -6.5 + (i + 1) * 0.3, 10, 2, 1, 4),
    walkable: true,
  }));
  const exit = { ...box(-17, -0.5, 6, 26, 1, 4), walkable: true };
  const withExit = { ...map, blocks: [...map.blocks, ...steps, exit] };
  expect(full(withExit, 'oneWayPit')).toEqual([]);
  expect(
    full(
      {
        ...withExit,
        playerSpawn: p(4, -6),
        checkpoints: [{ position: p(-4) }],
      },
      'unreachable',
    ),
  ).toEqual([]);
});
it('uznaje za wyjście również inny peron bez połączenia z miejscem zeskoku', () => {
  const map = pitMap(6);
  const steps = Array.from({ length: 20 }, (_, i) => ({
    ...box(9 + i * 2, -6.5 + (i + 1) * 0.3, 0, 2, 1, 4),
    walkable: true,
  }));
  const platform = { ...box(52, -0.5, 0, 8, 1, 8), walkable: true };
  const withExit = {
    ...map,
    blocks: [...map.blocks, ...steps, platform],
    checkpoints: [{ position: p(52) }],
  };
  expect(full(withExit, 'oneWayPit')).toEqual([]);
  expect(full(withExit, 'unreachable')).toEqual([]);
});
it.each(['peron', 'tory'])(
  'M15 zachowuje dojście do celów i kontakt ze spawnami przy starcie z miejsca %s',
  (start) => {
    const map = auditMaps.get('m15-kamienna')!;
    const tracks = map.objectivePositions!.odnoga!;
    const data = {
      ...map,
      playerSpawn: start === 'tory' ? tracks : map.playerSpawn,
      checkpoints: [...(map.checkpoints ?? []), { position: tracks }],
    };
    const findings = auditMap(data, { full: true });
    expect(
      findings
        .filter((f) => f.rule === 'unreachable' || f.rule === 'oneWayPit')
        .map((f) => [f.rule, f.path]),
    ).toEqual([]);
  },
  30000,
);
it('przy wyznaczaniu trasy gracza odrzuca zeskok poniżej progu ratowania po upadku', () => {
  const map = pitMap(tuning.missions.pion.fallRecoverM + 0.1);
  expect(full(map, 'unreachable').map((f) => f.path)).toContain(
    'checkpoints[0]',
  );
});
it('akceptuje strzelca na odłączonej wyspie tylko przy wolnej linii ognia', () => {
  const sniper = { ...p(16), kind: 'sniper' };
  const island = { ...box(16, -0.5, 0, 6, 1, 6), walkable: true };
  const map = {
    blocks: [floor, island],
    spawnPoints: [sniper],
    checkpoints: [{ position: sniper }],
  };
  expect(full(map, 'unreachable').map((f) => f.path)).toEqual([
    'checkpoints[0]',
  ]);
  expect(
    full(
      { ...map, blocks: [...map.blocks, box(10, 3, 0, 1, 6, 30)] },
      'unreachable',
    ).map((f) => f.path),
  ).toEqual(expect.arrayContaining(['checkpoints[0]', 'spawnPoints[0]']));
});
it('scala dwa kanały barwy tego samego obiektu i rozróżnia odległość spawnu od progu', () => {
  const colored = { ...car, color: '#ff0010', emissive: '#ff0010' };
  expect(full({ decor: [colored] }, 'forbiddenColor')).toMatchObject([
    { count: 2, severity: 'error' },
  ]);
  const close = full(
    { minSpawnDistance: 6, spawnPoints: [p(0, 0, -1)] },
    'spawnTooClose',
  )[0]!;
  const far = full(
    { minSpawnDistance: 6, spawnPoints: [p(0, 0, -5)] },
    'spawnTooClose',
  )[0]!;
  expect(close.score).toBeGreaterThan(far.score);
});
it('stosuje kalibrację wyłącznie na mapie z pomiarem', () => {
  expect(full(modelScene, 'drawBudget', cost)[0]?.severity).toBe('info');
  expect(
    full({ ...modelScene, id: 'm18-strojenie' }, 'drawBudget', cost)[0]
      ?.severity,
  ).toBe('warn');
});
it('rozróżnia warstwę naklejki, pustą ramę, panel świetlny i grafikę bez tekstu', () => {
  expect(
    full(
      {
        blocks: [
          floor,
          { ...wall, material: 'a' },
          { ...wall, material: 'b', polygonOffset: true },
        ],
      },
      'zFighting',
    ),
  ).toEqual([]);
  expect(
    full(
      { decor: [car, { model: 'lab_blast_door_frame', position: p() }] },
      'modelInModel',
    ),
  ).toEqual([]);
  expect(
    full(
      {
        lights: [{ position: p(0, 3) }],
        displayPanels: [{ position: p(0.8, 3), size: p(2, 1, 0.1) }],
      },
      'lampWithoutFixture',
    ),
  ).toEqual([]);
  expect(
    full(
      {
        signs: [
          {
            ...panel,
            text: undefined,
            texture: 'arrow',
            position: p(0, 1, -3.4),
          },
        ],
        blocks: [floor, wall],
      },
      'signFacingWall',
    ),
  ).toEqual([]);
});
it('model lekko wsunięty w ścianę i spotkanie odległe od wejścia', () => {
  expect(
    full(
      { ...modelScene, blocks: [floor, box(2, 1, 0, 0.05, 2, 4)] },
      'modelInWall',
    ),
  ).toEqual([]);
  expect(
    full(
      {
        minSpawnDistance: 1,
        checkpoints: [{ position: p(4) }],
        encounters: [
          { zone: { position: p(), size: p(2, 2, 2) }, spawnPoints: [p(4)] },
        ],
      },
      'spawnTooClose',
    ),
  ).toEqual([]);
  expect(
    full(
      {
        encounters: [
          {
            zone: { position: p(), size: p(2, 2, 2) },
            spawnPoints: [p(0, 0, 2)],
          },
        ],
      },
      'spawnInView',
    ),
  ).toEqual([]);
});
it('duży płat zachowuje odległe miejsca tej samej reguły i liczy bliskie sondy', () => {
  const rows = full(
    {
      playerSpawn: p(-4, 4),
      blocks: [{ ...raised, size: p(12, 1, 4) }],
      checkpoints: [{ position: p(4, 4) }],
    },
    'fallOff',
  );
  expect(rows.length).toBeGreaterThan(1);
  expect(rows.some((f) => f.count > 1)).toBe(true);
  expect(rows.every((f) => f.score >= 0 && f.score <= 100)).toBe(true);
  expect(
    full({ playerSpawn: p(0, 4), blocks: [raised], killPlane: -8 }, 'fallOff'),
  ).toEqual([]);
});
it('wyjątek wymaga powodu i pasuje do dokładnej ścieżki', () => {
  const m = {
    ...base,
    decor: [car],
    auditIgnore: [
      { rule: 'meshWithoutCollision', path: 'decor[0]', reason: 'makieta' },
    ],
  };
  expect(
    auditMap(m, { full: true }).some((f) => f.rule === 'noCollisionLargeProp'),
  ).toBe(false);
  expect(() =>
    auditMap({ ...m, auditIgnore: [{ ...m.auditIgnore[0]!, reason: ' ' }] }),
  ).toThrow();
});
