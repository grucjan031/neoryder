import { describe, expect, it } from 'vitest';
import { createArena, vec } from '../../tools/arenas/lib/arena.mjs';
import { createPrimitives } from '../../tools/arenas/lib/prims.mjs';
import { RUN_PROFILE, checkArena } from '../../tools/arenas/lib/check.mjs';

const rect = (minX: number, maxX: number, minZ: number, maxZ: number) => ({
  minX,
  maxX,
  minZ,
  maxZ,
});
const codes = (report: ReturnType<typeof checkArena>) =>
  report.errors.map((e) => e.code);

/** Minimalna arena runu spełniająca profil combat; testy psują po jednym progu. */
function syntheticRun(
  options: {
    size?: number;
    elite?: boolean;
    levels?: boolean;
    ramp?: boolean;
    wall?: boolean;
    spawns?: number;
  } = {},
) {
  const { size = 80, elite = false, levels = true, ramp = true } = options;
  const half = size / 2;
  const arena = createArena({
    id: 'syntheticRun',
    name: 'Syntetyczna',
    bounds: rect(-half, half, -half, half),
    exclusive: false,
  });
  const p = createPrimitives(arena);
  arena.roomMeta({
    type: elite ? 'elite' : 'combat',
    playerSpawn: vec(0, 0, half - 3),
    doors: [
      {
        id: 'entry',
        role: 'entry',
        position: vec(0, 1.5, half),
        size: vec(4, 3, 1),
      },
      {
        id: 'exit',
        role: 'exit',
        position: vec(0, 1.5, -half),
        size: vec(4, 3, 1),
      },
    ],
  });
  p.floor(rect(-half, half, -half, half), 0, 'asphalt');
  if (options.wall !== false)
    p.wall(vec(0, 0, -20), vec(0, 0, 20), 4, 1, 'facade');
  if (levels) {
    arena.block({
      size: vec(12, 3.2, 12),
      position: vec(-25, 1.6, 20),
      material: 'concrete',
      walkable: true,
    });
    if (ramp) p.ramp({ from: vec(-25, 3.2, 14), to: vec(-25, 0, 3), width: 3 });
    if (elite) {
      arena.block({
        size: vec(12, 6.4, 12),
        position: vec(25, 3.2, 20),
        material: 'concrete',
        walkable: true,
      });
      p.ramp({ from: vec(25, 6.4, 14), to: vec(25, 0, 1), width: 3 });
    }
  }
  for (const [name, r, kind] of [
    ['A', rect(-half, half, 10, half), 'open'],
    ['B', rect(-half, half, -10, 10), 'dense'],
    ['C', rect(-half, half, -half, -10), 'low'],
  ] as const)
    arena.zone(name, r, kind);
  const models = [
    'city_car',
    'city_crates',
    'city_barrier',
    'city_kiosk',
    'city_vending',
  ];
  for (let i = 0; i < 20; i++)
    arena.decor(models[i % models.length]!, vec(-30 + i * 3, 0, 30));
  for (let i = 0; i < (options.spawns ?? 18); i++)
    arena.spawn(vec(-30 + i * 3, 0, 33));
  return arena;
}

describe('profil run w checkArena', () => {
  it('akceptuje poprawną arenę combat i elite z progami z briefu', () => {
    const combat = checkArena(syntheticRun(), undefined, { profile: 'run' });
    expect(codes(combat)).toEqual([]);
    expect(combat.metrics.routeBlockedM).toBeGreaterThanOrEqual(8);
    expect(RUN_PROFILE.combat).toMatchObject({
      areaM2: 3500,
      levels: 2,
      spawns: 10,
    });
    expect(RUN_PROFILE.elite).toMatchObject({
      areaM2: 6000,
      levels: 3,
      spawns: 14,
    });
    const elite = checkArena(
      syntheticRun({ size: 100, elite: true }),
      undefined,
      {
        profile: 'run',
      },
    );
    expect(codes(elite)).toEqual([]);
  });

  it('profil dużych aren pozostaje niezmieniony i odrzuca arenę runu', () => {
    const report = checkArena(syntheticRun());
    expect(codes(report)).toEqual(
      expect.arrayContaining([
        'dimensions',
        'walkable-area',
        'height-levels',
        'capture-points',
      ]),
    );
  });

  it('wymiar: combat 70–100 m, elite 90–130 m', () => {
    expect(
      codes(
        checkArena(syntheticRun({ size: 60 }), undefined, { profile: 'run' }),
      ),
    ).toContain('dimensions');
    expect(
      codes(
        checkArena(syntheticRun({ size: 104 }), undefined, { profile: 'run' }),
      ),
    ).toContain('dimensions');
    // 80 m wystarcza dla combat, ale nie dla elite.
    expect(
      codes(
        checkArena(syntheticRun({ size: 80, elite: true }), undefined, {
          profile: 'run',
        }),
      ),
    ).toContain('dimensions');
  });

  it('powierzchnia: combat ≥3500 m², elite ≥6000 m²', () => {
    const small = checkArena(
      syntheticRun({ size: 70, levels: false }),
      undefined,
      { profile: 'run' },
    );
    expect(small.metrics.areaM2).toBeGreaterThan(3500);
    const tight = syntheticRun({ size: 100, elite: true });
    expect(
      checkArena(tight, undefined, { profile: 'run' }).metrics.areaM2,
    ).toBeGreaterThan(6000);
  });

  it('poziomy: ≥2 (elite ≥3) i każdy połączony rampą', () => {
    expect(
      codes(
        checkArena(syntheticRun({ levels: false }), undefined, {
          profile: 'run',
        }),
      ),
    ).toContain('height-levels');
    const noRamp = checkArena(syntheticRun({ ramp: false }), undefined, {
      profile: 'run',
    });
    expect(codes(noRamp)).toContain('level-ramps');
    // Elite z dwoma poziomami nie spełnia progu trzech.
    const thin = syntheticRun({ size: 100 });
    thin.arenaMeta({});
    const room = thin.toRoom();
    room.type = 'elite';
    expect(
      codes(checkArena(room, thin.metadata, { profile: 'run' })),
    ).toContain('height-levels');
  });

  it('strefy 3–5, spawny ≥10 (elite ≥14), udział modelu ≤20%', () => {
    const arena = syntheticRun({ spawns: 9 });
    expect(codes(checkArena(arena, undefined, { profile: 'run' }))).toContain(
      'spawn-count',
    );
    const many = syntheticRun();
    many.metadata.zones.push(
      ...['D', 'E', 'F'].map((n) => ({
        name: n,
        rect: rect(-30, 30, 10, 30),
        kind: 'open' as const,
      })),
    );
    expect(codes(checkArena(many, undefined, { profile: 'run' }))).toContain(
      'zones',
    );
    const few = syntheticRun();
    few.metadata.zones.length = 2;
    expect(codes(checkArena(few, undefined, { profile: 'run' }))).toContain(
      'zones',
    );
    const same = syntheticRun();
    for (let i = 0; i < 40; i++) same.decor('city_car', vec(i, 0, 36));
    expect(codes(checkArena(same, undefined, { profile: 'run' }))).toContain(
      'prop-share',
    );
  });

  it('linia start → wyjście nie może być prosta', () => {
    const straight = checkArena(syntheticRun({ wall: false }), undefined, {
      profile: 'run',
    });
    expect(codes(straight)).toContain('straight-route');
  });
});
