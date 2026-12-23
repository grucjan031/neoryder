import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import type { GameEvents, Team } from '../../src/core/events';
import { EntityRegistry } from '../../src/core/entities';
import { tuning } from '../../src/core/tuning';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { MechanismSystem } from '../../src/world/mechanisms';
import type { HazardTarget } from '../../src/world/hazards';
import { loadRoom, roomSchema } from '../../src/world/roomSchema';
import {
  mechanismObstacles,
  mechanismSchema,
  type MechanismDefinition,
} from '../../src/world/mechanismSchema';
import yard from '../../src/data/rooms/mechanismYard.json';
import pl from '../../src/data/ui/mechanisms.pl.json';
import en from '../../src/data/i18n/en/ui/mechanisms.pl.json';
import sfx from '../../src/data/audio/sfx.json';
import { MECHANISM_CUES } from '../../src/world/mechanismSchema';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const fn of cleanup.splice(0).reverse()) fn();
});

const at = (x: number, y = 0, z = 0) => ({ x, y, z });
const lever = {
  kind: 'switch' as const,
  look: 'lever' as const,
  position: at(0, 1.3, 5),
  yaw: 0,
};
const mech = (
  effects: MechanismDefinition['effects'],
  extra: Partial<MechanismDefinition> = {},
): MechanismDefinition =>
  mechanismSchema.parse({
    id: 'm',
    prompt: 'use',
    mode: 'once',
    triggers: [lever],
    effects,
    ...extra,
  });

function setup(mechanisms: MechanismDefinition[]) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const world = new rapier.World(at(0));
  const targets: HazardTarget[] = [];
  const add = (x: number, y = 0.9, z = 0, team: Team = 'enemy', hp = 1000) => {
    const id = entities.create(team, team);
    damage.register(id, new Health(() => hp));
    targets.push({ id, position: at(x, y, z), radius: 0.3, halfHeight: 0.6 });
    return id;
  };
  const playerId = add(30, 0.9, 0, 'player');
  const pushed: { id: number; feet: { x: number; y: number; z: number } }[] =
    [];
  const calls: string[] = [];
  const system = new MechanismSystem({
    bus,
    entities,
    damage,
    world,
    hurtboxes: new Hurtboxes(),
    playerId,
    mechanisms,
    tuning: tuning.mechanisms,
    gravity: tuning.physics.gravity,
    targets: () => targets,
    push: (id, feet) => pushed.push({ id, feet }),
    detonate: (id) => calls.push(`detonate:${id}`),
    supply: ({ heal, energy }) => calls.push(`supply:${heal}:${energy}`),
  });
  const hits: GameEvents['damage_dealt'][] = [];
  const cues: string[] = [];
  bus.on('damage_dealt', (e) => hits.push(e));
  bus.on('mechanism_cue', (e) => cues.push(e.cue));
  cleanup.push(() => {
    system.dispose();
    world.free();
  });
  const step = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      damage.step(1 / 60);
      system.step(1 / 60);
      world.step();
    }
  };
  return {
    system,
    bus,
    damage,
    world,
    targets,
    add,
    playerId,
    pushed,
    calls,
    hits,
    cues,
    step,
  };
}

describe('dane mechanizmów', () => {
  it('poligon przechodzi walidację i ma nowe pola', () => {
    expect(loadRoom(yard).mechanisms).toHaveLength(8);
  });

  it('odrzuca błędne odwołania i połączenia', () => {
    const room = structuredClone(yard) as unknown as {
      mechanisms: MechanismDefinition[];
    };
    const base = room.mechanisms;
    const bad = (change: (list: MechanismDefinition[]) => void) => {
      const copy = structuredClone(base);
      change(copy);
      return roomSchema.safeParse({ ...yard, mechanisms: copy }).success;
    };
    expect(bad(() => undefined)).toBe(true);
    expect(bad((l) => (l[1]!.id = l[0]!.id))).toBe(false);
    expect(bad((l) => (l[0]!.prompt = 'brak'))).toBe(false);
    expect(bad((l) => (l[0]!.mode = 'repeat'))).toBe(false);
    expect(
      bad((l) =>
        l[2]!.effects.push({ kind: 'hazards', ids: ['brak'], action: 'off' }),
      ),
    ).toBe(false);
    expect(
      bad((l) =>
        l[2]!.effects.push({
          kind: 'mover',
          from: at(0, 1, 13),
          to: at(5, 1, 13),
          size: at(1, 2, 1),
        }),
      ),
    ).toBe(false);
  });

  it('teksty PL i EN mają te same klucze, a każdy sygnał ma dźwięk', () => {
    expect(Object.keys(en.prompts)).toEqual(Object.keys(pl.prompts));
    expect(Object.keys(en.messages)).toEqual(Object.keys(pl.messages));
    const cues = sfx.rules
      .filter((r) => r.event === 'mechanism_cue')
      .map((r) => (r as { when: { cue: string } }).when.cue);
    expect(cues.sort()).toEqual([...MECHANISM_CUES].sort());
  });

  it('nawigacja dostaje obie pozycje ruchomej bryły po obrocie', () => {
    const blocks = mechanismObstacles([
      mech([
        {
          kind: 'mover',
          from: at(0, 1),
          to: at(4, 1),
          size: at(3, 2, 1),
          yaw: Math.PI / 2,
        },
      ]),
    ]);
    expect(blocks.map((b) => b.position.x)).toEqual([0, 4]);
    expect(blocks[0]!.size.x).toBeCloseTo(1);
    expect(blocks[0]!.size.z).toBeCloseTo(3);
  });
});

describe('użycie i tryby', () => {
  it('celownik wybiera przełącznik w zasięgu i tylko gotowy', () => {
    const s = setup([mech([{ kind: 'message', text: 'supply' }])]);
    const eye = at(0, 1.3, 7);
    expect(s.system.focus(eye, at(0, 0, -1), 2.6)).toEqual({
      id: 'm',
      prompt: 'use',
    });
    expect(s.system.focus(eye, at(0, 0, -1), 1)).toBeNull();
    expect(s.system.focus(eye, at(1), 2.6)).toBeNull();
    expect(s.system.use('m')).toBe(true);
    s.step(0.1);
    expect(s.system.focus(eye, at(0, 0, -1), 2.6)).toBeNull();
    expect(s.system.use('m')).toBe(false);
  });

  it('ściana zasłania przełącznik, a bryła, w której jest osadzony, tylko od tyłu', () => {
    const wall = (s: ReturnType<typeof setup>, p: number[], h: number[]) => {
      s.world.createCollider(
        rapier.ColliderDesc.cuboid(h[0]!, h[1]!, h[2]!)
          .setTranslation(p[0]!, p[1]!, p[2]!)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
      s.world.step();
    };
    const effects = [{ kind: 'message' as const, text: 'supply' }];
    // Dźwignia na licu ściany o grubości 0,3 m: bryła celowania wystaje z drugiej strony.
    const plate = setup([mech(effects)]);
    wall(plate, [0, 1.5, 4.85], [3, 1.5, 0.15]);
    expect(plate.system.focus(at(0, 1.3, 7), at(0, 0, -1), 2)?.id).toBe('m');
    expect(plate.system.focus(at(0, 1.3, 3), at(0, 0, 1), 1.7)).toBeNull();
    // Cienka ściana działowa tuż obok dźwigni: z sąsiedniego pokoju nie działa.
    wall(plate, [0.2, 1.5, 6.5], [0.02, 1.5, 1.5]);
    expect(plate.system.focus(at(1.8, 1.3, 5.2), at(-1), 1.58)).toBeNull();
    // Skrytka (`none`) w środku skrzyni: skrzynia jej nie zasłania, z żadnej strony.
    const stash = setup([
      mech(effects, {
        triggers: [{ ...lever, look: 'none', size: at(1.2, 1.2, 1.2) }],
      }),
    ]);
    wall(stash, [0, 1.3, 5], [0.5, 0.5, 0.5]);
    for (const side of [1, -1])
      expect(
        stash.system.focus(at(0, 1.3, 5 + 2 * side), at(0, 0, -side), 1.5)?.id,
      ).toBe('m');
    // Ściana za skrzynią już ją zasłania.
    wall(stash, [0, 1.5, 4.4], [3, 1.5, 0.05]);
    expect(stash.system.focus(at(0, 1.3, 3), at(0, 0, 1), 2)).toBeNull();
  });

  it('toggle przesuwa drzwi tam i z powrotem i zmienia podpowiedź', () => {
    const door = mech(
      [{ kind: 'mover', from: at(0, 1), to: at(0, 4), size: at(2, 2, 0.2) }],
      { mode: 'toggle', prompt: 'openDoor', promptOn: 'closeDoor' },
    );
    const s = setup([door]);
    s.system.use('m');
    s.step(3);
    expect(s.system.state()[0]).toMatchObject({
      on: true,
      phase: 'ready',
      movers: [1],
    });
    expect(s.system.focus(at(0, 1.3, 7), at(0, 0, -1), 3)?.prompt).toBe(
      'closeDoor',
    );
    s.system.use('m');
    s.step(3);
    expect(s.system.state()[0]).toMatchObject({ on: false, movers: [0] });
    expect(s.cues).toEqual(['lever', 'move', 'stop', 'lever', 'move', 'stop']);
  });

  it('drzwi czekają, aż postać zejdzie z drogi', () => {
    const s = setup([
      mech([
        { kind: 'mover', from: at(-3, 1), to: at(0, 1), size: at(2, 2, 0.4) },
      ]),
    ]);
    s.add(0);
    s.system.use('m');
    s.step(4);
    const { movers } = s.system.state()[0]!;
    expect(movers[0]).toBeGreaterThan(0.2);
    expect(movers[0]).toBeLessThan(0.8);
    s.targets[1]!.position.x = 9;
    s.step(4);
    expect(s.system.state()[0]!.movers[0]).toBe(1);
    expect(s.hits).toHaveLength(0);
  });

  it('repeat wraca po holdS i odnawia się', () => {
    const s = setup([
      mech(
        [
          {
            kind: 'mover',
            from: at(0, 0.1),
            to: at(0, 2.1),
            size: at(2, 0.2, 2),
            moveS: 1,
          },
        ],
        { mode: 'repeat', holdS: 2, cooldownS: 1 },
      ),
    ]);
    const platform = s.system.platforms()[0]!;
    expect(platform.state.y).toBeCloseTo(0.2);
    s.system.use('m');
    s.step(1.1);
    expect(platform.state.y).toBeCloseTo(2.2);
    s.step(2);
    expect(s.system.state()[0]!.phase).toBe('cooldown');
    expect(platform.state.y).toBeCloseTo(0.2);
    s.step(1.1);
    expect(s.system.state()[0]!.phase).toBe('ready');
  });
});

describe('skutki', () => {
  it('ładunek zapowiada upadek, miażdży wroga na konto gracza i wypycha ocalałego', () => {
    const s = setup([
      mech([
        {
          kind: 'mover',
          motion: 'drop',
          from: at(0, 8),
          to: at(0, 1),
          size: at(3, 2, 2),
        },
      ]),
    ]);
    const weak = s.add(0, 0.9, 0, 'enemy', 100);
    const strong = s.add(1, 0.9, 0, 'enemy', 5000);
    const far = s.add(6, 0.9);
    s.system.use('m');
    s.step(tuning.mechanisms.warnS - 0.1);
    expect(s.system.state()[0]!.phase).toBe('warn');
    expect(s.hits).toHaveLength(0);
    s.step(3);
    expect(s.hits.find((h) => h.target === weak)).toMatchObject({
      killed: true,
      source: s.playerId,
    });
    expect(s.hits.some((h) => h.target === far)).toBe(false);
    const out = s.pushed.find((p) => p.id === strong)!;
    expect(Math.abs(out.feet.x) > 1.7 || Math.abs(out.feet.z) > 1.2).toBe(true);
    expect(out.feet.y).toBeCloseTo(0);
  });

  it('fala ładunku nie sięga pięter nad miejscem upadku', () => {
    const s = setup([
      mech([
        {
          kind: 'mover',
          motion: 'drop',
          from: at(0, 12),
          to: at(0, 1),
          size: at(2, 2, 2),
          shockM: 4,
        },
      ]),
    ]);
    const near = s.add(4.5);
    const balcony = s.add(4.5, 6.1);
    s.system.use('m');
    s.step(4);
    expect(s.hits.map((h) => h.target)).toEqual([near]);
    expect(s.hits[0]!.amount).toBeCloseTo(
      tuning.mechanisms.dropDamage * tuning.mechanisms.dropEdgeFraction,
    );
    expect(balcony).not.toBe(near);
  });

  it('strefa pary rani i spowalnia tylko w środku, gracza słabiej', () => {
    const s = setup([
      mech([
        {
          kind: 'zone',
          element: 'steam',
          position: at(0, 1),
          size: at(4, 2, 4),
          durationS: 2,
        },
      ]),
    ]);
    const inside = s.add(0);
    s.add(5);
    s.targets[0]!.position.x = 1;
    s.system.use('m');
    s.step(tuning.mechanisms.warnS + 3);
    const own = s.hits.filter((h) => h.target === inside);
    expect(own).toHaveLength(4);
    expect(own[0]!.statuses).toEqual([
      { id: 'slowed', durationS: tuning.mechanisms.zones.steam.statusS },
    ]);
    const player = s.hits.find((h) => h.target === s.playerId)!;
    expect(player.amount).toBeCloseTo(
      own[0]!.amount * tuning.mechanisms.playerDamageFraction,
    );
    expect(new Set(s.hits.map((h) => h.target)).size).toBe(2);
  });

  it('cel do zniszczenia odpala wybuch na konto strzelca', () => {
    const s = setup([
      mech(
        [
          { kind: 'blast', position: at(0, 1) },
          { kind: 'hazards', ids: ['b'], action: 'detonate' },
          { kind: 'supply', heal: true },
        ],
        {
          delayS: 0,
          triggers: [{ kind: 'target', position: at(0, 1), size: at(1, 1, 1) }],
        },
      ),
    ]);
    const enemy = s.add(2);
    const target = s.system['targets'][0]!;
    expect(s.system.targetAlive(target.trigger)).toBe(true);
    s.damage.deal(target.id, {
      source: s.playerId,
      amount: 999,
      tags: ['#gun'],
    });
    expect(s.system.targetAlive(target.trigger)).toBe(false);
    expect(s.hits.find((h) => h.target === enemy)).toMatchObject({
      source: s.playerId,
    });
    expect(s.calls).toEqual(['detonate:b', 'supply:true:false']);
  });

  it('gaszenie świateł ogłusza wrogów w obszarze i wyłącza wskazany laser', () => {
    const s = setup([
      mech(
        [
          { kind: 'lights', area: { x0: -3, x1: 3, z0: -3, z1: 3 } },
          { kind: 'hazards', ids: ['l'], action: 'off' },
        ],
        { mode: 'toggle' },
      ),
    ]);
    const inside = s.add(0);
    s.add(5);
    expect(s.system.hazardDisabled('l')).toBe(false);
    s.system.use('m');
    expect(s.system.darkAreas()).toHaveLength(1);
    expect(s.system.hazardDisabled('l')).toBe(true);
    expect(s.hits.map((h) => [h.target, h.statuses?.[0]?.id])).toEqual([
      [inside, 'stunned'],
    ]);
    s.step(0.1);
    s.system.use('m');
    expect(s.system.darkAreas()).toHaveLength(0);
    expect(s.system.hazardDisabled('l')).toBe(false);
    s.step(0.1);
    s.system.use('m');
    expect(s.hits).toHaveLength(1);
    s.step(tuning.mechanisms.darkStunCooldownS);
    s.system.use('m');
    s.step(0.1);
    s.system.use('m');
    expect(s.hits).toHaveLength(2);
  });

  it('sprzątanie usuwa ciała, cele i nasłuch', () => {
    const s = setup([
      mech(
        [{ kind: 'mover', from: at(0, 1), to: at(0, 3), size: at(1, 1, 1) }],
        {
          triggers: [{ kind: 'target', position: at(5, 1), size: at(1, 1, 1) }],
        },
      ),
    ]);
    expect(s.world.bodies.len()).toBe(1);
    s.system.dispose();
    s.system.dispose();
    expect(s.world.bodies.len()).toBe(0);
    expect(s.world.colliders.len()).toBe(0);
    expect(s.system.use('m')).toBe(false);
  });
});
