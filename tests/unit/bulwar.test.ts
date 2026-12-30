import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { generateSectorMap } from '../../src/world/sectorMap';
import {
  bulwarSector,
  kuroganeSector,
  pickEnemySector,
} from '../../src/world/sectors';
import { roomDefinitions } from '../../src/world/rooms';
import { planWaves } from '../../src/world/threat';
import { Rng } from '../../src/core/rng';
import {
  enemyDefinitions,
  simulateSectorPath,
} from '../../src/balance/simulator';
import { simulateTypicalRuns, TYPICAL_PATH } from '../../src/balance/metaSim';

it('zachowuje mapę Kurogane sprzed R5d i pełny wynik meta z cenami w NOX', () => {
  const hash = (value: unknown) =>
    createHash('sha256').update(JSON.stringify(value)).digest('hex');
  const legacySector = structuredClone(kuroganeSector);
  for (const entry of legacySector.typeWeights) delete entry.weights.event;
  legacySector.guarantees = legacySector.guarantees.filter(
    (rule) => rule.type !== 'event',
  );
  expect(hash(generateSectorMap(legacySector, 'r5d'))).toBe(
    '661f8a15e63cdbc863ca3933218894167dd06b4d8b872f8d22d2f28719eab5d0',
  );
  expect(hash(simulateTypicalRuns())).toBe(
    'fc6b9c4bbd27102b8d463a3c3ebc7c97a93253c375547ffa494b7b08826602b2',
  );
});

it('każda mapa runu losuje z seeda jeden z dwóch zestawów wrogów', () => {
  const nodes = Array.from({ length: 40 }, (_, i) => `L${i}N1`);
  const ids = nodes.map((node) => pickEnemySector('zestawy', node).id);
  expect(ids).toEqual(nodes.map((node) => pickEnemySector('zestawy', node).id));
  for (const id of ['kurogane', 'bulwar'])
    expect(ids.filter((entry) => entry === id).length).toBeGreaterThan(8);
});

it('generuje powtarzalną mapę Bulwaru ze sklepem i elitami', () => {
  for (let i = 0; i < 40; i++) {
    const seed = String(i);
    const map = generateSectorMap(bulwarSector, seed);
    expect(map).toEqual(generateSectorMap(bulwarSector, seed));
    expect(map.sectorId).toBe('bulwar');
    expect(map.layers).toHaveLength(8);
    const nodes = map.layers.flat();
    for (const g of bulwarSector.guarantees)
      expect(
        nodes.filter(
          (n) =>
            n.type === g.type && n.layer >= g.fromLayer && n.layer <= g.toLayer,
        ).length,
      ).toBeGreaterThanOrEqual(g.min);
  }
});

it('rozwiązuje pule i mierzy większą presję przy tym samym czasie trasy', () => {
  expect(bulwarSector.roomPools?.combat).toEqual([
    'run1',
    'run2',
    'run3',
    'run4',
    'run5',
    'run6',
    'run7',
    'run8',
    'run9',
    'run10',
    'run11',
    'run12',
    'run13',
    'run14',
    'run15',
    'run16',
    'run17',
    'run18',
    'run19',
    'run20',
    'run21',
    'run22',
    'run23',
    'run24',
    'run25',
    'run26',
    'run27',
    'run28',
    'run29',
    'run30',
    'run31',
    'run32',
    'run33',
  ]);
  expect(bulwarSector.roomPools?.elite).toEqual([
    'run1',
    'run2',
    'run3',
    'run4',
    'run5',
    'run6',
    'run7',
    'run8',
    'run9',
    'run10',
    'run11',
    'run14',
    'run16',
    'run17',
    'run18',
    'run19',
    'run20',
    'run22',
    'run23',
    'run24',
    'run25',
    'run26',
    'run27',
    'run28',
    'run29',
    'run30',
    'run31',
    'run32',
    'run33',
  ]);
  for (const [type, ids] of Object.entries(bulwarSector.roomPools!))
    for (const id of ids!)
      expect(roomDefinitions.get(id)?.type).toBe(
        type === 'elite' ? 'combat' : type,
      );
  for (const pool of Object.values(bulwarSector.threat!.pools))
    for (const id of Object.keys(pool!))
      expect(enemyDefinitions.has(id)).toBe(true);
  const [base, act2] = [kuroganeSector, bulwarSector].map((sector) =>
    simulateSectorPath(sector, TYPICAL_PATH, 'r5d'),
  );
  expect(act2!.elapsedS).toBe(base!.elapsedS);
  // Bulwar jest co najmniej tak trudny dzięki składowi, nie budżetowi fal: bot wygrywa tam
  // nie częściej niż w Kurogane (docs/systems/combatBalance.md, „Sektory”).
  expect(act2!.pressure / base!.pressure).toBeGreaterThanOrEqual(0.88);
  expect(act2!.pressure / base!.pressure).toBeLessThanOrEqual(1.25);
});

it('elita Bulwaru gwarantuje ochroniarza Helixy zamiast egzekutora', () => {
  expect(bulwarSector.eliteGuarantee).toBe('helixGuard');
  const room = roomDefinitions.get('run5')!;
  for (let seed = 0; seed < 20; seed++) {
    const plan = planWaves(
      room,
      bulwarSector,
      { id: 'L3N1', type: 'elite', layer: 3, index: 0, next: [] },
      new Rng(seed),
    );
    const ids = plan.waves.flatMap((wave) => wave.groups.map((g) => g.enemy));
    expect(ids).toContain('helixGuard');
    expect(ids).not.toContain('executor');
  }
});
