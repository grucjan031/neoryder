import { describe, expect, it } from 'vitest';
import { difficultyArena, baselineProfile } from './difficultyHarness';
import { pickHealTarget } from '../../src/enemies/medicHeal';
import type { HealParams } from '../../src/enemies/medicHeal';
import { enemySchema } from '../../src/enemies/enemySchema';
import type { AllyView } from '../../src/enemies/types';
import helixMedic from '../../src/data/enemies/helixMedic.json';
import poisoner from '../../src/data/enemies/poisoner.json';

const params: HealParams = enemySchema.parse(helixMedic).heal!;
const origin = { x: 0, y: 1.5, z: 0 };
function ally(id: number, x: number, health: number, extra = {}): AllyView {
  return {
    id,
    position: { x, y: 0, z: 0 },
    health,
    maxHealth: 100,
    boss: false,
    chestY: 1,
    defId: 'helixGuard',
    kind: 'gunner',
    ...extra,
  };
}

describe('Sanitariusz: wybór celu', () => {
  it('bierze najbardziej rannego w zasięgu z linią wzroku', () => {
    const pick = pickHealTarget(
      1,
      origin,
      [ally(2, 4, 80), ally(3, 5, 40), ally(4, 3, 90)],
      params,
      () => true,
    );
    expect(pick).toEqual({
      ally: expect.objectContaining({ id: 3 }),
      ready: true,
    });
  });
  it('pomija lekko rannych, bossy i siebie (bez selfHeal)', () => {
    expect(
      pickHealTarget(
        1,
        origin,
        [
          ally(2, 4, 90),
          ally(3, 4, 10, { boss: true }),
          ally(1, 0, 10),
          ally(5, 4, 0),
        ],
        params,
        () => true,
      ),
    ).toBeUndefined();
    const self = pickHealTarget(
      1,
      origin,
      [ally(1, 0, 10)],
      { ...params, selfHeal: true },
      () => true,
    );
    expect(self?.ally.id).toBe(1);
  });
  it('bez LOS albo poza zasięgiem cel jest do podejścia, nie gotowy', () => {
    const blocked = pickHealTarget(
      1,
      origin,
      [ally(2, 4, 20)],
      params,
      () => false,
    );
    expect(blocked).toEqual({
      ally: expect.objectContaining({ id: 2 }),
      ready: false,
    });
    const far = pickHealTarget(
      1,
      origin,
      [ally(2, 14, 20)],
      params,
      () => true,
    );
    expect(far?.ready).toBe(false);
    expect(
      pickHealTarget(1, origin, [ally(2, 25, 20)], params, () => true),
    ).toBeUndefined();
    // Gotowy cel wygrywa z bardziej rannym, ale niewidocznym.
    const mixed = pickHealTarget(
      1,
      origin,
      [ally(2, 4, 10), ally(3, 5, 70)],
      params,
      (chest) => chest.x > 4.5,
    );
    expect(mixed).toEqual({
      ally: expect.objectContaining({ id: 3 }),
      ready: true,
    });
  });
  it('zgadza się ze schematem: ustawienia i brak bloku nie psują Truciciela', () => {
    expect(params.interruptDamageFrac).toBe(0.15);
    expect(enemySchema.parse(poisoner).heal).toBeUndefined();
    expect(
      enemySchema.safeParse({ ...poisoner, kind: 'gunner', heal: params })
        .success,
    ).toBe(false);
  });
});

describe('Sanitariusz: wiązka w symulacji', () => {
  async function setup() {
    const a = await difficultyArena(
      'normal',
      'leczenie',
      false,
      baselineProfile,
    );
    a.position.z = 16;
    const medic = a.spawn('helixMedic', { x: 0, y: 0, z: 3 });
    const target = a.spawn('helixGuard', { x: 3, y: 0, z: 4 });
    const healed: number[] = [];
    a.bus.on('enemy_healed', (e) => {
      if (e.id === target.id && e.sourceId === medic.id) healed.push(e.amount);
    });
    const hp = () => a.damage.health(target.id)!;
    return { a, medic, target, healed, hp };
  }

  it('leczy hpPerS × dt, nie ponad maxHP, i ustawia wiązkę', async () => {
    const { a, medic, target, healed, hp } = await setup();
    try {
      a.damage.deal(target.id, { source: a.player, tags: ['t'], amount: 30 });
      const start = hp().current;
      a.step(5);
      a.step(30);
      expect(medic.current.healBeam?.target).toBe(target.id);
      const gained = hp().current - start;
      expect(gained).toBeGreaterThan(0);
      expect(gained).toBeCloseTo(
        healed.reduce((s, v) => s + v, 0),
        5,
      );
      expect(gained).toBeLessThanOrEqual(params.hpPerS * (35 / 60) + 1e-6);
      a.step(600);
      expect(hp().current).toBeLessThanOrEqual(hp().max);
      expect(hp().current).toBe(hp().max);
      expect(medic.current.healBeam).toBeUndefined();
    } finally {
      a.dispose();
    }
  });

  it('po zakończeniu wiązki działa cooldownS, potem leczy znowu', async () => {
    const { a, medic, target, hp } = await setup();
    try {
      a.damage.deal(target.id, { source: a.player, tags: ['t'], amount: 12 });
      a.step(120);
      expect(hp().current).toBe(hp().max);
      a.damage.deal(target.id, { source: a.player, tags: ['t'], amount: 20 });
      const wounded = hp().current;
      a.step(60);
      expect(hp().current).toBe(wounded);
      expect(medic.current.healBeam).toBeUndefined();
      a.step(60 * 2);
      expect(hp().current).toBeGreaterThan(wounded);
    } finally {
      a.dispose();
    }
  });

  it('obrażenia powyżej progu przerywają wiązkę, potem cooldown', async () => {
    const { a, medic, target, hp } = await setup();
    try {
      a.damage.deal(target.id, { source: a.player, tags: ['t'], amount: 60 });
      a.step(20);
      expect(medic.current.healBeam).toBeDefined();
      const limit = params.interruptDamageFrac * a.damage.health(medic.id)!.max;
      a.damage.deal(medic.id, {
        source: a.player,
        tags: ['t'],
        amount: limit + 1,
      });
      a.step(2);
      expect(medic.current.healBeam).toBeUndefined();
      const at = hp().current;
      a.step(60);
      expect(hp().current).toBe(at);
    } finally {
      a.dispose();
    }
  });

  it('nie leczy po śmierci celu i kończy wiązkę po maxChannelS', async () => {
    const { a, medic, target, hp } = await setup();
    try {
      a.damage.deal(target.id, {
        source: a.player,
        tags: ['t'],
        amount: hp().max - 1,
      });
      a.step(20);
      expect(medic.current.healBeam).toBeDefined();
      a.damage.deal(target.id, {
        source: a.player,
        tags: ['t'],
        amount: 99999,
      });
      a.step(3);
      expect(medic.current.healBeam).toBeUndefined();
    } finally {
      a.dispose();
    }
  });

  it('bez bloku heal (Truciciel) nie leczy, tylko rzuca truciznę', async () => {
    const a = await difficultyArena(
      'normal',
      'leczenie2',
      false,
      baselineProfile,
    );
    try {
      a.position.z = 16;
      const p = a.spawn('poisoner', { x: 0, y: 0, z: 3 });
      const target = a.spawn('helixGuard', { x: 3, y: 0, z: 4 });
      a.damage.deal(target.id, { source: a.player, tags: ['t'], amount: 30 });
      const at = a.damage.health(target.id)!.current;
      a.step(180);
      expect(a.damage.health(target.id)!.current).toBe(at);
      expect(p.current.healBeam).toBeUndefined();
    } finally {
      a.dispose();
    }
  });
});

describe('Sanitariusz: boss', () => {
  it('rannego bossa w zasięgu nie leczy, a zwykłego wroga obok tak', async () => {
    const a = await difficultyArena(
      'normal',
      'leczenie-boss',
      false,
      baselineProfile,
    );
    try {
      a.position.z = 16;
      const medic = a.spawn('helixMedic', { x: 0, y: 0, z: 3 });
      const boss = a.spawn('securityChief', { x: 3, y: 0, z: 4 });
      expect(boss.definition.kind).toBe('boss');
      const healed: number[] = [];
      a.bus.on('enemy_healed', (e) => {
        if (e.id === boss.id) healed.push(e.amount);
      });
      const health = a.damage.health(boss.id)!;
      a.damage.deal(boss.id, {
        source: a.player,
        tags: ['t'],
        amount: health.max * 0.5,
      });
      const wounded = health.current;
      a.step(300);
      expect(healed).toHaveLength(0);
      expect(medic.current.healBeam).toBeUndefined();
      expect(health.current).toBeLessThanOrEqual(wounded);
      // Kontrola: ten sam układ ze zwykłym wrogiem kończy leczeniem.
      const guard = a.spawn('helixGuard', { x: -3, y: 0, z: 4 });
      const guardHealth = a.damage.health(guard.id)!;
      a.damage.deal(guard.id, {
        source: a.player,
        tags: ['t'],
        amount: guardHealth.max * 0.5,
      });
      const before = guardHealth.current;
      a.step(120);
      expect(guardHealth.current).toBeGreaterThan(before);
    } finally {
      a.dispose();
    }
  });
});
