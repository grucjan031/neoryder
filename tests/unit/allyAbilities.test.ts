import { describe, expect, it } from 'vitest';
import {
  Ally,
  type AllyEnvironment,
  type AllyHostile,
  type AllyEvent,
} from '../../src/allies/ally';
import {
  abilityTarget,
  type AbilitySituation,
  type AbilityTarget,
} from '../../src/allies/abilities';
import { allyDefinitions } from '../../src/allies/allySchema';
import { allyStats, gearDefinitions } from '../../src/allies/progression';
import { Health } from '../../src/combat/damage';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';

const point = (x: number, z = 0) => ({ x, y: 0, z });
const hostile = (id: number, x: number, z = 0): AllyHostile => ({
  id,
  position: point(x, z),
  centerM: 0,
  attackingPlayer: false,
  hpFraction: 0.8,
});
const byId = (id: string) =>
  [...allyDefinitions.values()]
    .flatMap((d) => d.abilities)
    .find((a) => a.id === id)!;
function setup(id = 'nadia', seed = 'druzyna') {
  const hostiles: AllyHostile[] = [
    { ...hostile(11, 2), elite: true },
    hostile(12, 3),
    hostile(13, 4),
  ];
  const leader = { position: point(1), yaw: 0, alive: true, hpFraction: 0.39 };
  const shots: { id: string; target: AbilityTarget }[] = [];
  const events: AllyEvent[] = [];
  const situation: AbilitySituation = {
    origin: point(0),
    range: 10,
    leader,
    hostiles,
    targetId: 11,
    order: 'follow',
    clear: () => true,
  };
  const env: AllyEnvironment = {
    leader: () => leader,
    hostiles: () => hostiles,
    clear: () => true,
    ground: () => 0,
    mates: () => [],
    navigation: () => null,
    fire: () => {},
    emit: (_, e) => events.push(e),
    useAbility: (_, a, t) => {
      shots.push({ id: a.id, target: t });
      return true;
    },
  };
  const def = allyDefinitions.get(id)!,
    stats = allyStats(def);
  const ally = new Ally(
    1,
    def,
    0,
    point(0),
    new Health(() => stats.get('maxHealth')),
    stats,
    env,
    tuning.allies,
    new Rng(seed),
  );
  return { ally, events, hostiles, leader, shots, situation };
}

describe('umiejętności drużyny', () => {
  it('Namiar wybiera widoczną elitę w zasięgu', () => {
    const s = setup().situation;
    const a = byId('namiar');
    expect(abilityTarget(a, s)?.id).toBe(11);
    expect(abilityTarget(a, { ...s, range: 1 })).toBeUndefined();
    expect(abilityTarget(a, { ...s, clear: () => false })).toBeUndefined();
    expect(
      abilityTarget(a, { ...s, hostiles: [hostile(9, 1)] }),
    ).toBeUndefined();
  });
  it('strzał rozróżnia granicę 60% i rozkaz skupienia ognia', () => {
    const { situation: s, hostiles } = setup(),
      a = byId('strzalPrzebijajacy');
    hostiles[0]!.hpFraction = 0.6;
    expect(abilityTarget(a, s)?.id).toBe(11);
    hostiles[0]!.hpFraction = 0.59;
    expect(abilityTarget(a, s)).toBeUndefined();
    expect(abilityTarget(a, { ...s, order: 'focus' })?.id).toBe(11);
  });
  it('tarcza wymaga żywego, rannego gracza w promieniu 8 m', () => {
    const { situation: s, leader } = setup(),
      a = byId('tarczaPolowa');
    leader.position = point(8);
    expect(abilityTarget(a, s)?.position).toEqual(leader.position);
    leader.hpFraction = 0.4;
    expect(abilityTarget(a, s)).toBeUndefined();
    leader.hpFraction = 0.3;
    leader.position = point(8.01);
    expect(abilityTarget(a, s)).toBeUndefined();
    leader.position = point(2);
    leader.alive = false;
    expect(abilityTarget(a, s)).toBeUndefined();
  });
  it('granat znajduje środek między trzema przeciwnikami, także poza ich sylwetkami', () => {
    const s = setup().situation,
      a = byId('granatOgluszajacy');
    const group = [hostile(1, -3.3), hostile(2, 3.3), hostile(3, 0, 5.7)];
    const hit = abilityTarget(a, { ...s, hostiles: group });
    expect(hit).toBeDefined();
    for (const enemy of group)
      expect(
        Math.hypot(
          enemy.position.x - hit!.position.x,
          enemy.position.z - hit!.position.z,
        ),
      ).toBeLessThanOrEqual(4);
    expect(
      abilityTarget(a, { ...s, hostiles: group.slice(0, 2) }),
    ).toBeUndefined();
    expect(
      abilityTarget(a, {
        ...s,
        hostiles: [...group.slice(0, 2), hostile(3, 0, 9)],
      }),
    ).toBeUndefined();
  });
  for (const def of allyDefinitions.values())
    for (const ability of def.abilities) {
      it(`${ability.name} — AI respektuje poziom, odnowienie i powtarzalność seeda`, () => {
        const simulate = () => {
          const { ally, shots, events } = setup(def.id);
          ally.level = ability.unlockLevel - 1;
          ally.step(1 / 60);
          expect(shots.some((s) => s.id === ability.id)).toBe(false);
          ally.level = ability.unlockLevel;
          for (let i = 0; i < 2; i++) ally.step(1 / 60);
          expect(shots.filter((s) => s.id === ability.id)).toHaveLength(1);
          for (let i = 0; i < (ability.cooldownS - 1) * 60; i++)
            ally.step(1 / 60);
          expect(shots.filter((s) => s.id === ability.id)).toHaveLength(1);
          for (let i = 0; i < 61; i++) ally.step(1 / 60);
          expect(shots.filter((s) => s.id === ability.id)).toHaveLength(2);
          expect(
            events.filter(
              (e) => e.type === 'bark' && e.kind === `ability_${ability.id}`,
            ),
          ).toHaveLength(2);
          return { shots, events };
        };
        expect(simulate()).toEqual(simulate());
      });
    }
  it('zmiana pokoju zachowuje pozostały czas odnowienia umiejętności', () => {
    const first = setup('szron').ally;
    const shield = byId('tarczaPolowa');
    first.level = shield.unlockLevel;
    expect(first.useAbility(shield)).toBe(true);
    first.step(1);
    const next = setup('szron').ally;
    next.level = first.level;
    next.restoreAttempt({ cooldowns: first.exportCooldowns() });
    expect(next.useAbility(shield)).toBe(false);
    expect(next.exportCooldowns()?.[shield.id]).toBe(shield.cooldownS - 1);
  });
  it('autostrzykawka wstaje po 4 s raz, również po odtworzeniu pokoju', () => {
    const { ally } = setup('szron');
    ally.reviveAfterS = [...gearDefinitions.values()].find(
      (g) => g.reviveAfterS,
    )?.reviveAfterS;
    ally.knockDown(null);
    ally.step(3.9);
    expect(ally.down).toBe(true);
    ally.step(0.1);
    expect(ally.down).toBe(false);
    expect(ally.injectorUsed).toBe(true);
    ally.knockDown(null);
    ally.step(4.1);
    expect(ally.down).toBe(true);
    const restored = setup('szron').ally;
    restored.reviveAfterS = ally.reviveAfterS;
    restored.restoreAttempt({ kills: 2, injectorUsed: true });
    restored.knockDown(null);
    restored.step(4.1);
    expect(restored.down).toBe(true);
    expect(restored.kills).toBe(2);
  });
});
