import { describe, expect, it } from 'vitest';
import { qaMap, type QaMapData, type QaRule } from '../../src/world/mapQa';
import { invalid, qaMaps } from '../../tools/maps/mapQaCatalog';
import baseline from './mapQa.baseline.json';

const v = (x: number, y: number, z: number) => ({ x, y, z });
const floor = (x0: number, z0: number, w: number, d: number) => ({
  position: v(x0 + w / 2, -0.25, z0 + d / 2),
  size: v(w, 0.5, d),
  walkable: true,
});
const room = (extra: Partial<QaMapData>): QaMapData => ({
  playerSpawn: v(0, 0, 0),
  blocks: [],
  ...extra,
});
const rules = (map: QaMapData, rule: QaRule) =>
  qaMap(map, { mapId: 'test' }).filter((f) => f.rule === rule);

describe('modelFacingWall', () => {
  const wall = { position: v(0, 1.5, 0), size: v(10, 3, 0.3) };
  it('lodówka frontem w ścianie, z wolnym tyłem', () => {
    const map = room({
      blocks: [wall],
      decor: [{ model: 'blk_fridge', position: v(0, 0, -0.645), yaw: 0 }],
    });
    const [f, ...rest] = rules(map, 'modelFacingWall');
    expect(rest).toEqual([]);
    expect(f).toMatchObject({ severity: 'error', path: 'decor[0]' });
  });
  it('lodówka tyłem do ściany, symetryczny rekwizyt i wyjątek −Z są w porządku', () => {
    const map = room({
      blocks: [wall],
      decor: [
        { model: 'blk_fridge', position: v(0, 0, -0.59), yaw: Math.PI },
        { model: 'res_side_table', position: v(3, 0, -0.6), yaw: 0 },
        // Strona użytkownika biurka dyrektorskiego to −Z: tył (+Z) przy ścianie jest poprawny.
        { model: 'off_executive_desk', position: v(-3, 0, -0.85), yaw: 0 },
      ],
    });
    expect(rules(map, 'modelFacingWall')).toEqual([]);
  });
});

describe('seatWrongSide', () => {
  const desk = { model: 'off_executive_desk', position: v(0, 0, 0), yaw: 0 };
  it('krzesło po stronie użytkownika, przodem do biurka', () => {
    const map = room({
      decor: [
        desk,
        { model: 'off_office_chair', position: v(0, 0, -1.1), yaw: 0 },
      ],
    });
    expect(rules(map, 'seatWrongSide')).toEqual([]);
  });
  it('krzesło po stronie bez użytkownika', () => {
    const map = room({
      decor: [
        desk,
        { model: 'off_office_chair', position: v(0, 0, 1.1), yaw: Math.PI },
      ],
    });
    const found = rules(map, 'seatWrongSide');
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain('bez użytkownika');
  });
  it('krzesło obrócone tyłem do biurka', () => {
    const map = room({
      decor: [
        desk,
        { model: 'off_office_chair', position: v(0, 0, -1.1), yaw: Math.PI },
      ],
    });
    const found = rules(map, 'seatWrongSide');
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain('tyłem');
  });
  it('krzesło daleko od biurka nie należy do niego', () => {
    const map = room({
      decor: [
        desk,
        { model: 'off_office_chair', position: v(0, 0, 4), yaw: 0 },
      ],
    });
    expect(rules(map, 'seatWrongSide')).toEqual([]);
  });
});

describe('tiltedModel', () => {
  const block = (
    model: string,
    rotation: { x: number; y: number; z: number },
  ) => ({
    position: v(0, 0.9, 0),
    size: v(0.8, 1.8, 0.8),
    model,
    rotation,
  });
  it('przechylona i odwrócona lodówka to błąd', () => {
    const map = room({
      blocks: [
        block('blk_fridge', v(0.5, 0, 0)),
        {
          ...block('blk_fridge', v(0, Math.PI / 2, Math.PI)),
          position: v(5, 0.9, 0),
        },
      ],
    });
    const found = rules(map, 'tiltedModel');
    expect(found.map((f) => f.severity)).toEqual(['error', 'error']);
  });
  it('gruz może leżeć krzywo, a obrót tylko w Y nie jest przechyłem', () => {
    const map = room({
      blocks: [
        block('ab_debris_pile', v(0.5, 0, 0)),
        { ...block('blk_fridge', v(0, 1.2, 0)), position: v(5, 0.9, 0) },
        // Euler (π, 0, π) to obrót o π w Y: model stoi prosto.
        {
          ...block('blk_fridge', v(Math.PI, 0, Math.PI)),
          position: v(9, 0.9, 0),
        },
      ],
    });
    expect(rules(map, 'tiltedModel')).toEqual([]);
  });
});

describe('stretchedModel', () => {
  it('skala detalu poza zakresem i niejednorodna osłona', () => {
    const map = room({
      decor: [
        { model: 'blk_fridge', position: v(0, 0, 0), scale: 3 },
        { model: 'blk_tv', position: v(4, 0, 0), scale: 0.3 },
      ],
      blocks: [
        { position: v(8, 0.5, 0), size: v(2, 1, 2), model: 'cover_low' },
      ],
    });
    expect(rules(map, 'stretchedModel').map((f) => f.path)).toEqual([
      'decor[0]',
      'decor[1]',
      'blocks[0]',
    ]);
  });
  it('skala 1, umiarkowana skala i osłona w proporcjach modelu przechodzą', () => {
    const map = room({
      decor: [
        { model: 'blk_fridge', position: v(0, 0, 0) },
        { model: 'blk_tv', position: v(4, 0, 0), scale: 1.4 },
      ],
      blocks: [
        { position: v(8, 0.5, 0), size: v(2.4, 1.1, 0.6), model: 'cover_low' },
        { position: v(12, 0.5, 0), size: v(0.6, 1, 2), model: 'cover_low' },
      ],
    });
    expect(rules(map, 'stretchedModel')).toEqual([]);
  });
});

describe('stairsInDoorway', () => {
  const door = { position: v(0, 1.5, 0), size: v(2, 3, 0.3) };
  const ramp = (z: number) => ({
    position: v(0, 0.8, z),
    size: v(2, 0.3, 4),
    rotation: v(-0.4, 0, 0),
    walkable: true,
  });
  it('rampa zaczyna się tuż za drzwiami', () => {
    const map = room({
      blocks: [floor(-10, -10, 20, 30), ramp(2.6)],
      doors: [door],
    });
    const found = rules(map, 'stairsInDoorway');
    expect(found.some((f) => f.path === 'doors[0]')).toBe(true);
  });
  it('rampa z podestem dalej od drzwi', () => {
    const map = room({
      blocks: [floor(-10, -10, 20, 30), ramp(6)],
      doors: [door],
    });
    expect(rules(map, 'stairsInDoorway')).toEqual([]);
  });
  it('otwór między odcinkami ściany też jest przejściem', () => {
    const map = room({
      blocks: [
        floor(-10, -10, 20, 30),
        { position: v(-3.5, 1.5, 0), size: v(5, 3, 0.3) },
        { position: v(3.5, 1.5, 0), size: v(5, 3, 0.3) },
        ramp(2.6),
      ],
    });
    expect(rules(map, 'stairsInDoorway')).toHaveLength(1);
  });
  it('bieg kończący się ścianą', () => {
    const map = room({
      blocks: [
        floor(-10, -10, 20, 30),
        ramp(10),
        { position: v(0, 2.5, 12.3), size: v(6, 5, 0.4) },
      ],
    });
    const found = rules(map, 'stairsInDoorway');
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain('ścianą');
  });
});

describe('placeholderDressing i bareRoom', () => {
  const crates = [0, 1, 2, 3, 4].map((i) => ({
    position: v(1 + i * 1.5, 0.4, 4),
    size: v(1, 0.8, 1),
  }));
  it('obszar pełen gołych brył', () => {
    const map = room({ blocks: [floor(0, 0, 8, 8), ...crates] });
    const found = rules(map, 'placeholderDressing');
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe('error');
  });
  it('bryły przeważone modelami nie są zastępczą oprawą', () => {
    const map = room({
      blocks: [floor(0, 0, 8, 8), ...crates],
      decor: [0, 1, 2, 3, 4, 5].map((i) => ({
        model: 'res_side_table',
        position: v(1 + i, 0, 1.5),
      })),
    });
    expect(rules(map, 'placeholderDressing')).toEqual([]);
  });
  it('pusta sala pod dachem, wypełniona sala bez zgłoszenia', () => {
    const roof = { position: v(8, 3.25, 4), size: v(16, 0.5, 8) };
    const bare = room({ blocks: [floor(0, 0, 16, 8), roof] });
    const found = rules(bare, 'bareRoom');
    expect(found).toHaveLength(1);
    expect(found[0]!.severity).toBe('warn');
    const dressed = room({
      blocks: [floor(0, 0, 16, 8), roof],
      decor: [1, 3, 5, 9, 11, 13].map((x) => ({
        model: 'res_side_table',
        position: v(x, 0, 4),
      })),
    });
    expect(rules(dressed, 'bareRoom')).toEqual([]);
  });
});

describe('repeatedModel', () => {
  const row = (model: string, yaw: (i: number) => number) =>
    [0, 1, 2, 3, 4].map((i) => ({
      model,
      position: v(i * 0.8, 0, 0),
      yaw: yaw(i),
    }));
  it('pięć identycznych skrzyń w linii', () => {
    const found = rules(
      room({ decor: row('blk_toy_chest', () => 0) }),
      'repeatedModel',
    );
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain('×5');
  });
  it('różne orientacje i dozwolony rząd krzeseł przechodzą', () => {
    expect(
      rules(
        room({ decor: row('blk_toy_chest', (i) => i * 0.7) }),
        'repeatedModel',
      ),
    ).toEqual([]);
    expect(
      rules(room({ decor: row('off_office_chair', () => 0) }), 'repeatedModel'),
    ).toEqual([]);
  });
});

const limits: Record<string, Record<string, number>> = Object.fromEntries(
  Object.entries(baseline).filter(([id]) => id !== '$comment'),
) as Record<string, Record<string, number>>;
it('katalog pokoi ładuje się, mapy w bazie istnieją', () => {
  expect(qaMaps.size).toBeGreaterThan(0);
  for (const id of Object.keys(limits))
    expect(qaMaps.has(id) || invalid.has(id), id).toBe(true);
});
it.each([...qaMaps.keys()])('%s mieści się w bazie błędów QA', (mapId) => {
  const counts: Record<string, number> = {};
  for (const f of qaMap(qaMaps.get(mapId)!, { mapId }))
    if (f.severity === 'error') counts[f.rule] = (counts[f.rule] ?? 0) + 1;
  expect(
    counts,
    'Wzrost oznacza regresję (nowa mapa bez wpisu: zero błędów), po spadku obniż bazę.',
  ).toEqual(limits[mapId] ?? {});
});
