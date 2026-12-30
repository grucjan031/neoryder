import { describe, expect, it } from 'vitest';
import {
  DamageLog,
  buildDeathReport,
  demoDeathReport,
  hitDirection,
  latestDeathReport,
} from '../../src/combat/damage/damageLog';
import { DamageSystem, Health } from '../../src/combat/damage';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import defeat from '../../src/data/ui/defeat.pl.json';
import text from '../../src/data/ui/deathReport.pl.json';

function setup(maxHealth = 100) {
  const bus = new EventBus();
  const registry = new EntityRegistry();
  const system = new DamageSystem(bus, registry);
  const playerId = registry.create('player', 'player');
  const health = new Health(() => maxHealth);
  system.register(playerId, health);
  const view = { yaw: 0 };
  const places = new Map([[playerId, { x: 0, z: 0 }]]);
  const log = new DamageLog(bus, {
    playerId,
    health,
    yaw: () => view.yaw,
    locate: (id) => places.get(id) ?? null,
  });
  const enemy = (enemyId: string): number => {
    const id = registry.create('assaulter', 'enemy');
    bus.emit('enemy_spawned', { id, enemyId });
    return id;
  };
  const hit = (
    source: number | null,
    amount: number,
    options: { tags?: string[]; dir?: [number, number] } = {},
  ): number =>
    system.deal(playerId, {
      source,
      amount,
      tags: options.tags ?? ['#gun'],
      ...(options.dir
        ? { dir: { x: options.dir[0], y: 0, z: options.dir[1] } }
        : {}),
    });
  const wait = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
      system.step(SIM_DT);
      log.step(SIM_DT);
    }
  };
  const changed = (): void =>
    bus.emit('health_changed', {
      id: playerId,
      current: health.current,
      max: health.max,
    });
  return {
    bus,
    registry,
    system,
    playerId,
    health,
    view,
    places,
    log,
    enemy,
    hit,
    wait,
    changed,
  };
}

/** Kierunki lotu pocisku przy widoku na −Z. */
const FRONT: [number, number] = [0, 1];
const BACK: [number, number] = [0, -1];

describe('kierunek trafienia', () => {
  it('atak bez kierunku dostaje go z położenia wroga, a bez położenia zostaje nieznany', () => {
    const s = setup();
    const boss = s.enemy('paragon');
    s.places.set(boss, { x: 0, z: -8 });
    s.hit(boss, 10, { tags: ['#laser'] });
    s.places.set(boss, { x: 8, z: 0 });
    s.hit(boss, 10, { tags: ['#laser'] });
    s.places.set(boss, { x: 0, z: 0 });
    s.hit(boss, 10, { tags: ['#laser'] });
    s.places.delete(boss);
    s.hit(boss, 10, { tags: ['#melee'] });
    // Podany kierunek ma pierwszeństwo, a otoczenie nadal go nie ma.
    s.places.set(boss, { x: 0, z: -8 });
    s.hit(boss, 10, { dir: BACK });
    s.hit(null, 10, { tags: ['#hazard', '#laser'] });
    expect(s.log.entries().map((entry) => entry.direction)).toEqual([
      'front',
      'right',
      null,
      null,
      'back',
      null,
    ]);
  });

  it('liczy przód, tył, lewo i prawo przy różnych obrotach', () => {
    expect(hitDirection({ x: 0, z: 1 }, 0)).toBe('front');
    expect(hitDirection({ x: 0, z: -1 }, 0)).toBe('back');
    expect(hitDirection({ x: -1, z: 0 }, 0)).toBe('right');
    expect(hitDirection({ x: 1, z: 0 }, 0)).toBe('left');
    // Obrót o 90° w lewo: przed graczem jest −X, więc atak z −X leci w +X.
    expect(hitDirection({ x: 1, z: 0 }, Math.PI / 2)).toBe('front');
    expect(hitDirection({ x: -1, z: 0 }, Math.PI / 2)).toBe('back');
    expect(hitDirection({ x: 0, z: 1 }, Math.PI)).toBe('back');
  });

  it('zapisuje kierunek względem widoku z chwili trafienia', () => {
    const s = setup();
    const gunner = s.enemy('gunner');
    s.hit(gunner, 10, { dir: FRONT });
    s.wait(1);
    s.view.yaw = Math.PI;
    s.hit(gunner, 10, { dir: FRONT });
    expect(s.log.entries().map((entry) => entry.direction)).toEqual([
      'front',
      'back',
    ]);
  });
});

describe('dziennik obrażeń', () => {
  it('pamięta rodzaj wroga, który zginął przed graczem', () => {
    const s = setup();
    const hunter = s.enemy('hunter');
    s.registry.destroy(hunter);
    s.hit(hunter, 100);
    expect(buildDeathReport(s.log)?.lastHit).toMatchObject({
      source: 'hunter',
      label: 'Łowca',
    });
  });

  it('przypisuje ładunek właścicielowi', () => {
    const s = setup();
    const grenadier = s.enemy('grenadier');
    const shell = s.registry.create('ordnance', 'enemy');
    s.bus.emit('enemy_ordnance', { id: shell, owner: grenadier });
    s.hit(shell, 100, { tags: ['#explosion', '#grenade'] });
    expect(s.log.entries()[0]).toMatchObject({
      source: 'grenadier',
      attack: 'explosion',
    });
  });

  it.each([
    [['#hazard', '#status', '#fall'], 'fall'],
    [['#hazard', '#elektrycznosc'], 'electricHazard'],
    [['#hazard', '#laser'], 'laserHazard'],
    [['#hazard', '#explosion', '#friendly_fire'], 'explosion'],
    [['#hazard', '#eliteBlast'], 'eliteBlast'],
    [['#hazard', '#status'], 'toxicHazard'],
    [['#fire', '#status'], 'burning'],
    [['#elektrycznosc', '#status'], 'overload'],
    [['#bleeding', '#status'], 'bleeding'],
    [[], 'unknown'],
  ])('obrażenia bez wroga %j nazywa %s', (tags, source) => {
    const s = setup();
    s.hit(null, 10, { tags });
    expect(s.log.entries()[0]).toMatchObject({ source, direction: null });
    expect(buildDeathReport(s.log)?.sources[0]?.label).toBe(
      text.sources[source as keyof typeof text.sources],
    );
  });

  it('liczy to, co faktycznie zabrane po osłonie i redukcji', () => {
    const s = setup();
    s.system.addGuard(s.playerId, () => 0.25);
    s.hit(s.enemy('gunner'), 40);
    expect(buildDeathReport(s.log)?.total).toBe(10);
  });

  it('obejmuje tylko okno przed ostatnim ciosem', () => {
    const s = setup();
    const gunner = s.enemy('gunner');
    s.hit(s.enemy('sniper'), 30);
    s.wait(tuning.damageLog.windowS + 0.5);
    s.hit(gunner, 10);
    s.wait(tuning.damageLog.windowS);
    s.hit(gunner, 5);
    const report = buildDeathReport(s.log)!;
    expect(report.total).toBe(15);
    expect(report.sources.map((source) => source.key)).toEqual(['gunner']);
  });

  it('przy przepełnieniu bufora nadpisuje najstarsze wpisy', () => {
    const s = setup(100000);
    const gunner = s.enemy('gunner');
    const sniper = s.enemy('sniper');
    const capacity = tuning.damageLog.capacity;
    for (let i = 0; i < capacity + 20; i++) {
      s.wait(SIM_DT);
      s.hit(i % 2 ? gunner : sniper, i + 1, { tags: ['#derived'] });
    }
    const entries = s.log.entries();
    expect(entries).toHaveLength(capacity);
    expect(entries[0]?.amount).toBe(21);
    expect(entries.at(-1)?.amount).toBe(capacity + 20);
  });

  it('łączy tiki jednego źródła w jeden wpis', () => {
    const s = setup(10000);
    const turret = s.enemy('laserTurret');
    for (let i = 0; i < 4; i++) {
      s.hit(turret, 1, { tags: ['#derived'] });
      s.wait(SIM_DT);
    }
    expect(s.log.entries()).toHaveLength(1);
    expect(s.log.entries()[0]?.amount).toBe(4);
  });

  it('zapisuje leczenie w przebiegu zdrowia', () => {
    const s = setup();
    const gunner = s.enemy('gunner');
    s.changed();
    s.hit(gunner, 50);
    s.changed();
    s.wait(2);
    s.health.heal(30);
    s.changed();
    s.wait(2);
    s.hit(gunner, 80);
    s.changed();
    const report = buildDeathReport(s.log)!;
    expect(report.total).toBe(130);
    expect(report.health.map((point) => point.ratio)).toEqual([
      1, 1, 0.5, 0.5, 0.8, 0.8, 0,
    ]);
    expect(report.health.at(-1)?.agoS).toBe(0);
  });

  it('udziały czterech największych źródeł i reszty sumują się do 100', () => {
    const s = setup();
    for (const [index, id] of [
      'gunner',
      'sniper',
      'hunter',
      'drone',
      'turret',
      'shade',
    ].entries())
      s.hit(s.enemy(id), index === 0 ? 11 : 7, { tags: ['#derived'] });
    const report = buildDeathReport(s.log)!;
    expect(report.sources).toHaveLength(5);
    expect(report.sources.at(-1)).toMatchObject({ key: 'other', amount: 14 });
    expect(report.sources.reduce((sum, x) => sum + x.percent, 0)).toBe(100);
  });

  it('pusty dziennik nie daje raportu, jeden wpis już tak', () => {
    const s = setup();
    expect(buildDeathReport(s.log)).toBeNull();
    s.hit(s.enemy('gunner'), 100);
    expect(buildDeathReport(s.log)?.sources).toEqual([
      { key: 'gunner', label: 'Strzelec', amount: 100, percent: 100 },
    ]);
  });

  it('udostępnia raport tylko po śmierci i zeruje się przy nowej próbie', () => {
    const s = setup();
    const gunner = s.enemy('gunner');
    s.hit(gunner, 40);
    expect(latestDeathReport()).toBeNull();
    s.hit(gunner, 40, { tags: ['#derived'] });
    s.wait(1);
    s.hit(gunner, 40);
    expect(latestDeathReport()?.total).toBe(100);
    s.health.reset();
    s.changed();
    expect(s.log.entries()).toEqual([]);
    expect(latestDeathReport()).toBeNull();
    s.hit(gunner, 100);
    expect(s.log.entries()[0]?.source).toBe('gunner');
    s.log.reset();
    expect(s.log.entries()).toEqual([]);
  });

  it('po zwolnieniu nie słucha zdarzeń', () => {
    const s = setup();
    s.log.dispose();
    s.hit(s.enemy('gunner'), 10);
    expect(s.log.entries()).toEqual([]);
  });
});

describe('reguły rad', () => {
  const rule = (s: ReturnType<typeof setup>, cause?: string) =>
    buildDeathReport(s.log, cause)!.advice.rule;

  it.each([
    ['ponad 60% od dwóch napastników', 31, 0.5, 'burst'],
    ['dokładnie 60% to za mało', 30, 0.5, 'default'],
    ['pełna sekunda to za długo', 31, 1, 'default'],
  ])('seria: %s', (_, amount, gap, expected) => {
    const s = setup();
    s.hit(s.enemy('gunner'), amount, { dir: FRONT });
    s.wait(gap);
    s.hit(s.enemy('drone'), 30, { dir: FRONT });
    // Trzeci i czwarty rodzaj rozpraszają udziały, żeby nie zadziałała reguła 3.
    s.wait(2);
    s.hit(s.enemy('sniper'), 20, { dir: FRONT });
    s.hit(s.enemy('turret'), 100, { tags: ['#derived'], dir: FRONT });
    const report = buildDeathReport(s.log)!;
    expect(report.burst).toBeGreaterThan(0);
    expect(report.advice.rule === 'burst').toBe(expected === 'burst');
  });

  it('seria wymaga kilku źródeł: jeden mocny cios to nie seria', () => {
    const s = setup();
    s.hit(s.enemy('sniper'), 100, { dir: FRONT });
    expect(rule(s)).toBe('source');
  });

  it.each([
    [30, 30, 'behind'],
    [29, 31, 'default'],
  ])('z tyłu %i, z przodu %i: %s', (back, front, expected) => {
    const s = setup();
    s.hit(s.enemy('gunner'), back / 2, { dir: BACK });
    s.wait(2);
    s.hit(s.enemy('drone'), back / 2, { dir: BACK });
    s.wait(2);
    s.hit(s.enemy('sniper'), front / 2, { dir: FRONT });
    s.wait(2);
    s.hit(s.enemy('turret'), front / 2, { dir: FRONT });
    expect(rule(s)).toBe(expected);
  });

  it.each([
    [50, 25, 'source'],
    [49, 26, 'default'],
  ])('jeden rodzaj %i z %i: %s', (main, rest, expected) => {
    const s = setup();
    // Dwóch napastników tego samego rodzaju liczy się razem.
    s.hit(s.enemy('gunner'), main - 20, { dir: FRONT });
    s.wait(2);
    s.hit(s.enemy('gunner'), 20, { dir: FRONT });
    s.wait(2);
    s.hit(s.enemy('drone'), rest, { dir: FRONT });
    s.wait(2);
    s.hit(s.enemy('sniper'), 25, { dir: FRONT });
    const advice = buildDeathReport(s.log)!.advice;
    expect(advice.rule).toBe(expected);
    if (expected === 'source')
      expect(advice.text).toBe(text.enemies.gunner.tip);
  });

  it.each([
    [40, 'environment'],
    [39, 'default'],
  ])('podłoże i efekty w czasie %i%%: %s', (lingering, expected) => {
    const s = setup();
    s.hit(null, lingering / 2, { tags: ['#hazard', '#elektrycznosc'] });
    s.wait(2);
    s.hit(null, lingering / 2, { tags: ['#fire', '#status'] });
    s.wait(2);
    s.hit(s.enemy('gunner'), (100 - lingering) / 2, { dir: FRONT });
    s.wait(2);
    s.hit(s.enemy('drone'), (100 - lingering) / 2, { dir: FRONT });
    expect(rule(s)).toBe(expected);
  });

  it('w innym razie radzi na sprawcę ostatniego ciosu, choć przyczyna mówi co innego', () => {
    const s = setup();
    s.hit(s.enemy('gunner'), 10, { dir: FRONT });
    s.wait(2);
    s.hit(s.enemy('drone'), 10, { dir: FRONT });
    s.wait(2);
    s.hit(s.enemy('leaper'), 10, { dir: FRONT });
    expect(buildDeathReport(s.log, 'assaulter')?.advice).toEqual({
      rule: 'default',
      text: text.enemies.leaper.tip,
    });
  });

  it('gdy ostatniego ciosu nie zadał wróg, daje dotychczasową radę dla przyczyny', () => {
    const s = setup();
    s.hit(s.enemy('gunner'), 10, { dir: FRONT });
    s.wait(2);
    s.hit(s.enemy('drone'), 10, { dir: FRONT });
    s.wait(2);
    s.hit(null, 10, { tags: [] });
    expect(buildDeathReport(s.log, 'drone')?.advice).toEqual({
      rule: 'default',
      text: defeat.causes.drone.tips[0],
    });
    expect(buildDeathReport(s.log, 'boss:Kane')?.advice.text).toBe(
      defeat.causes.boss.tips[0],
    );
  });

  it('komenda demo pokazuje każdą regułę', () => {
    expect([1, 2, 3, 4, 5].map((n) => demoDeathReport(n)?.advice.rule)).toEqual(
      ['burst', 'behind', 'source', 'environment', 'default'],
    );
    expect(demoDeathReport(6)).toBeNull();
  });

  it('każdy wróg z danych ma nazwę i radę', () => {
    const files = import.meta.glob<{ id: string }>(
      '../../src/data/enemies/*.json',
      { eager: true, import: 'default' },
    );
    expect(Object.keys(text.enemies).sort()).toEqual(
      Object.values(files)
        .map((definition) => definition.id)
        .sort(),
    );
  });
});
