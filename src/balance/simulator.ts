import { DamageSystem, Health, Hurtboxes } from '../combat/damage';
import { plasmaBladeDefinition } from '../combat/melee/bladeSchema';
import type { BladeDefinition } from '../combat/melee/bladeSchema';
import { PlasmaBlade } from '../combat/melee/plasmaBlade';
import { PowerSlots } from '../combat/powers/slots';
import { PlayerEnergy } from '../combat/powers/energy';
import type { Power, PowerDeps } from '../combat/powers/power';
import { createPower, powerDefinitions } from '../combat/powers/registry';
import { StatusSystem } from '../combat/status';
import {
  blastDamageTags,
  blastRadius,
  sampleClusterCharge,
} from '../combat/weapons/fireModes/projectile';
import type { ProjectileSpec } from '../combat/weapons/projectiles';
import { Weapon } from '../combat/weapons/weapon';
import { weaponDefinitions } from '../combat/weapons/weaponSchema';
import type { WeaponDefinition } from '../combat/weapons/weaponSchema';
import { EntityRegistry } from '../core/entities';
import { EventBus } from '../core/events';
import type { EntityId } from '../core/events';
import type { Action, InputSnapshot } from '../core/input';
import { SIM_DT } from '../core/loop';
import { Rng } from '../core/rng';
import { Stats } from '../core/stats';
import type { StatId, StatModifier } from '../core/stats';
import { tuning } from '../core/tuning';
import type { Tuning } from '../core/tuning';
import { Boss } from '../enemies/boss';
import { enemySchema } from '../enemies/enemySchema';
import type { BossPattern, EnemyDefinition } from '../enemies/enemySchema';
import { loadoutDefinitions } from '../progression/loadout';
import { ImplantSystem } from '../progression/implants';
import {
  SynergySystem,
  type SynergyDefinition,
} from '../progression/synergies';
import { planWaves } from '../world/threat';
import { roomDefinitions } from '../world/rooms';
import type { SectorDefinition } from '../world/sectorSchema';
import type { NodeType } from '../core/runTypes';

export const MAX_TIME_S = 120;

const powerInput: InputSnapshot = {
  pressed: new Set(['power', 'power2']),
  held: new Set(['power', 'power2']),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};

/** Koszt rzeczywiście zaplanowanych wrogów na zadanej trasie, bez przywołań bossa. */
export function simulateSectorPath(
  sector: SectorDefinition,
  path: readonly NodeType[],
  seed: string,
  threatLevel = 0,
) {
  const rng = new Rng(seed);
  let pressure = 0;
  let kills = 0;
  let elapsedS = 0;
  for (const [index, type] of path.entries()) {
    elapsedS += sector.expectedDurationS[type]!;
    if (type !== 'combat' && type !== 'elite') continue;
    const node = {
      type,
      layer: index + 1,
      index: 0,
      id: `L${index + 1}N1`,
      next: [],
    };
    const id = rng
      .fork(`room-layout:${node.id}`)
      .pick([...sector.roomPools![type]!].sort());
    const plan = planWaves(
      roomDefinitions.get(id)!,
      sector,
      node,
      rng,
      threatLevel,
    );
    for (const wave of plan.waves) {
      for (const group of wave.groups) {
        kills += group.count;
        const cost = enemyDefinitions.get(group.enemy)?.threatCost;
        if (cost === undefined)
          throw new Error(`Brak kosztu zagrożenia: ${group.enemy}`);
        pressure += cost * group.count;
      }
    }
  }
  return { elapsedS, pressure, kills };
}
/** Miara bramki: czas zabicia tylu wrogów danego typu po kolei. */
export const PACK_SIZE = 5;
// Te same bazy co Arena.playerStats; bez implantów i synergii.
export const PLAYER_STATS = {
  maxEnergy: 100,
  energyRegen: 25,
  heatCapacity: 100,
  coolingRate: 45,
} as const;

export type Attack =
  | { kind: 'weapon'; definition: WeaponDefinition }
  | { kind: 'powers'; ids: readonly string[]; core?: 'echo' | 'feedbackLoop' }
  | { kind: 'blade'; definition: BladeDefinition; mode: 'combo' | 'heavy' };

export interface SimulationOptions {
  /** Status obecny na zwykłym przeciwniku na początku starcia. */
  initialStatus?: { id: string; durationS: number };
  implants?: readonly string[];
  synergies?: readonly SynergyDefinition[];
  buildTags?: readonly string[];
  /** Cele stoją co metr. Dla ostrza zakładamy, że każdy cel mieści się w cięciu. */
  arcGroupSize?: number;
  maxTimeS?: number;
  playerStats?: Partial<Record<StatId, number>>;
  targetModifiers?: readonly StatModifier[];
  settings?: Tuning;
  /** null = otwarta przestrzeń; odległość ściany od celu. */
  wallDistanceM?: number | null;
  /** Idealizacja z briefu: wszystkie przebicia sumują się na tym samym celu. */
  repeatPierce?: boolean;
  /**
   * Liczba wrogów zabijanych po kolei (domyślnie 1). Po śmierci pojawia się
   * natychmiast następny, świeży, w tym samym miejscu; ciepło, odnowienia,
   * energia i zegary przechodzą dalej, statusy znikają z martwym celem.
   */
  count?: number;
}

export type BossTimelineEvent = { phase: number; timeS: number } & (
  { kind: 'phase' } | { kind: 'pattern'; pattern: BossPattern['kind'] }
);

export interface SimulationResult {
  /** Czas zabicia ostatniego z `count` celów; ∞, gdy nie wszystkie padły. */
  ttkS: number;
  kills: number;
  killTimesS: number[];
  dps: number;
  damage: number;
  elapsedS: number;
  shots: number;
  powerUses: number;
  overheats: number;
  statusDamage: number;
  appliedStatuses: string[];
  warnings: string[];
  bossTimeline?: BossTimelineEvent[];
}

export const enemyDefinitions = new Map(
  Object.values(
    import.meta.glob('../data/enemies/*.json', {
      eager: true,
      import: 'default',
    }),
  )
    .map((raw) => enemySchema.parse(raw))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((def) => [def.id, def]),
);

/** Bez obrażeń albo mierzone osobno na fizyce (`spellBalance.ts`). */
const SEPARATE_POWERS: ReadonlySet<string> = new Set([
  'focus',
  'barrier',
  'fireball',
  'timeRewind',
  'heal',
  'quantumAllies',
  'stun',
  'spectralArmor',
  'spectralDaggers',
  'spectralWolf',
  'gravityWell',
  'phaseStep',
  'soulBind',
]);

export function damagingPowerIds(
  ids: readonly string[],
  warnings: string[],
): string[] {
  return ids.filter((id) => {
    const def = powerDefinitions.get(id);
    if (!def) {
      warnings.push(`Pominięto nieznaną moc: ${id}.`);
      return false;
    }
    const kind: string = def.kind;
    switch (def.kind) {
      case 'cone':
        return def.damage > 0 || def.wallSlamDamage > 0;
      case 'chain':
        return def.damage > 0;
      default: {
        if (!SEPARATE_POWERS.has(kind))
          warnings.push(
            `Pominięto nieobsługiwany rodzaj mocy: ${kind} (${id}).`,
          );
        return false;
      }
    }
  });
}

export function simulate(
  attack: Attack,
  enemy: EnemyDefinition,
  options: SimulationOptions = {},
): SimulationResult {
  const settings = options.settings ?? tuning;
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const owner = entities.create('player', 'player');
  const damage = new DamageSystem(bus, entities);
  const stats = new Stats({
    damage: 1,
    attackSpeed: 1,
    ...PLAYER_STATS,
    ...options.playerStats,
  });
  const grouped = options.arcGroupSize !== undefined;
  if (
    grouped &&
    ((attack.kind !== 'blade' &&
      (attack.kind !== 'weapon' || attack.definition.fireMode !== 'arc')) ||
      enemy.kind === 'boss' ||
      options.count !== undefined ||
      !Number.isSafeInteger(options.arcGroupSize) ||
      options.arcGroupSize! < 1)
  )
    throw new Error(
      'Grupa wymaga ostrza lub Łukomiotu i zwykłych wrogów w jednym starciu.',
    );
  const count = Math.max(
    1,
    Math.floor(options.arcGroupSize ?? options.count ?? 1),
  );
  const implants = new ImplantSystem(stats);
  implants.set(options.implants ?? []);
  const energy = new PlayerEnergy(owner, stats, bus, settings);
  const origin = { x: 0, y: 0, z: 0 };
  const dir = { x: 0, y: 0, z: -1 };
  const ranges =
    attack.kind === 'weapon'
      ? [
          'rangeM' in attack.definition
            ? attack.definition.rangeM
            : 'projectileSpeed' in attack.definition
              ? attack.definition.projectileSpeed *
                attack.definition.projectileLifetimeS
              : attack.definition.radiusM,
        ]
      : attack.kind === 'blade'
        ? [...attack.definition.combo, attack.definition.heavy].map(
            (strike) => strike.reach,
          )
        : attack.ids.flatMap((id) => {
            const def = powerDefinitions.get(id);
            if (def?.kind === 'cone') return [def.range];
            if (def?.kind === 'chain') return [def.rangeM];
            return [];
          });
  const maxDistance = enemy.kind === 'boss' ? enemy.attackRange : Infinity;
  const position = { x: 0, y: 0, z: -Math.min(...ranges, 1, maxDistance) / 2 };
  const hurtboxMultiplier = enemy.drone?.hurtboxMultiplier ?? 1;
  const aim = () => ({ origin, dir });
  const statuses = new StatusSystem(bus, damage, {
    position: (id) =>
      groupPositions.get(id) ?? (id === target ? position : null),
    targets: () => (grouped ? liveTargets().map((t) => t.id) : [target]),
  });
  const hurtboxes = new Hurtboxes();
  const bossTimeline: BossTimelineEvent[] | undefined =
    enemy.kind === 'boss' ? [] : undefined;
  // Nieruchomy gracz przeżywa cały pomiar, ale przyjęty impuls blokuje moce jak na arenie.
  if (
    options.implants?.length ||
    options.synergies?.length ||
    enemy.boss?.phases.some((phase) =>
      phase.patterns.some((p) => p.kind === 'gridHack'),
    )
  )
    damage.register(owner, new Health(() => Infinity), {
      stats,
      outgoing: () => stats.get('damage'),
    });
  const result: SimulationResult = {
    ttkS: Infinity,
    kills: 0,
    killTimesS: [],
    dps: 0,
    damage: 0,
    elapsedS: 0,
    shots: 0,
    powerUses: 0,
    overheats: 0,
    statusDamage: 0,
    appliedStatuses: [],
    warnings: [],
    ...(bossTimeline ? { bossTimeline } : {}),
  };
  const minions: EntityId[] = [];
  const createTarget = (): {
    id: EntityId;
    health: Health;
    boss: Boss | null;
  } => {
    if (enemy.kind === 'boss') {
      const boss = new Boss(
        { bus, rng: new Rng('balance'), tuning: settings },
        {
          entities,
          damage,
          hurtboxes,
          statuses,
          spawnModifiers: options.targetModifiers ?? [],
          getTarget: () => ({ id: owner, position: origin }),
          // Jeden znacznik daleko od gracza: pomiar uwzględnia gridHack bez ruchu.
          spawnPoints: [{ x: 0, y: 0, z: 20 }],
          // Pomiar stacjonarny pomija lot i odbicie pocisków bossa.
          projectiles: { spawn: () => 0, addInterceptor: () => () => {} },
          spawnEnemy: (id) => {
            const minion = entities.create(id, 'enemy');
            minions.push(minion);
            return { id: minion, removed: false, current: { state: 'idle' } };
          },
        },
        enemy,
        position,
      );
      bossTimeline?.push({
        kind: 'phase',
        phase: boss.phase,
        timeS: result.elapsedS,
      });
      return { id: boss.id, health: damage.health(boss.id)!, boss };
    }
    const id = entities.create(enemy.kind, 'enemy');
    const targetStats = new Stats({
      maxHealth: enemy.maxHealth,
      moveSpeed: enemy.moveSpeed,
      damage: enemy.damage,
    });
    for (const modifier of options.targetModifiers ?? [])
      targetStats.add(modifier);
    const health = new Health(() => targetStats.get('maxHealth'));
    damage.register(id, health, {
      stats: targetStats,
      damageTakenScale: enemy.damageTakenScale,
    });
    if (options.initialStatus) statuses.apply(id, options.initialStatus, owner);
    return { id, health, boss: null };
  };
  let { id: target, health, boss } = createTarget();
  const groupPositions = new Map<EntityId, typeof position>();
  const group = grouped
    ? [
        { id: target, health },
        ...Array.from({ length: count - 1 }, createTarget),
      ]
    : [];
  group.forEach((unit, index) =>
    groupPositions.set(unit.id, { ...position, x: index }),
  );
  const liveTargets = () =>
    group
      .filter((unit) => !unit.health.dead)
      .map((unit) => ({ id: unit.id, position: groupPositions.get(unit.id)! }));
  const recordedKills = new Set<EntityId>();
  const removeTarget = () => {
    if (boss) {
      boss.dispose();
      for (const id of minions.splice(0)) entities.destroy(id);
    } else {
      damage.unregister(target);
      entities.destroy(target);
      hurtboxes.removeEntity(target);
    }
  };
  if (bossTimeline) {
    bus.on('boss_phase', ({ id, phase }) => {
      if (id === target)
        bossTimeline.push({ kind: 'phase', phase, timeS: result.elapsedS });
    });
    bus.on('enemy_telegraph', ({ id, kind }) => {
      if (id !== target || !boss) return;
      if (
        kind === 'aim' ||
        kind === 'slam' ||
        kind === 'swipe' ||
        kind === 'charge' ||
        kind === 'leap' ||
        kind === 'wave' ||
        kind === 'sweep' ||
        kind === 'summon' ||
        kind === 'swarm' ||
        kind === 'malfunction' ||
        kind === 'shield' ||
        kind === 'laser' ||
        kind === 'push' ||
        kind === 'barrier' ||
        kind === 'grab' ||
        kind === 'gridHack'
      )
        bossTimeline.push({
          kind: 'pattern',
          pattern: kind === 'aim' ? 'fan' : kind,
          phase: boss.phase,
          timeS: result.elapsedS,
        });
    });
  }
  bus.on('damage_dealt', (event) => {
    if (event.target !== target && !groupPositions.has(event.target)) return;
    result.damage += event.amount;
    if (event.tags.includes('#status')) result.statusDamage += event.amount;
  });
  bus.on('status_applied', ({ status, target: affected }) => {
    // Statusy nałożone przez bossa na gracza nie należą do wyników narzędzia.
    if (affected === owner) return;
    if (!result.appliedStatuses.includes(status))
      result.appliedStatuses.push(status);
  });
  bus.on('power_used', () => result.powerUses++);
  let wasOverheated = false;
  bus.on('heat_changed', ({ overheated }) => {
    if (overheated && !wasOverheated) result.overheats++;
    wasOverheated = overheated;
  });

  const delayed: {
    at: number;
    damage: number;
    tags: readonly string[];
    radiusM: number;
    distanceM: number;
  }[] = [];
  const hit = (spec: ProjectileSpec): EntityId => {
    const count =
      (options.repeatPierce ?? true) ? (spec.pierce?.count ?? 1) : 1;
    for (let i = 0; i < count; i++)
      damage.deal(target, {
        source: spec.owner,
        amount:
          spec.damage *
          hurtboxMultiplier *
          Math.pow(1 - (spec.pierce?.falloff ?? 0), i),
        tags: spec.tags,
        dir,
        point: position,
        ...(spec.statuses ? { statuses: spec.statuses } : {}),
      });
    if (spec.explode) {
      const tags = blastDamageTags(spec.explode.tags);
      damage.deal(target, {
        source: spec.owner,
        amount: spec.explode.damage,
        tags,
        dir,
        point: position,
        ...(spec.explode.statuses ? { statuses: spec.explode.statuses } : {}),
      });
      bus.emit('explosion', {
        point: position,
        radiusM: blastRadius(spec.explode.radiusM, stats),
        owner: spec.owner,
        tags,
      });
    }
    const cluster = spec.explode?.cluster;
    if (cluster && spec.effectRng) {
      for (let i = 0; i < cluster.count; i++) {
        const { lifetimeS, distanceM } = sampleClusterCharge(
          spec.effectRng,
          cluster.scatterM,
          settings.weapons,
        );
        const radiusM = blastRadius(cluster.radiusM, stats);
        if (distanceM <= radiusM)
          delayed.push({
            at: result.elapsedS + lifetimeS,
            damage: cluster.damage,
            radiusM,
            distanceM,
            tags: blastDamageTags(spec.tags),
          });
      }
    }
    return target;
  };
  const weapon =
    attack.kind === 'weapon'
      ? new Weapon(
          owner,
          { bus, rng: new Rng('balance'), tuning: settings },
          stats,
          {
            projectiles: {
              spawn: hit,
              ...(grouped
                ? {
                    nearbyTargets: (point, radius) =>
                      liveTargets().filter(
                        (t) =>
                          Math.hypot(
                            t.position.x - point.x,
                            t.position.z - point.z,
                          ) <= radius,
                      ),
                    wallBetween: () => false,
                  }
                : {}),
            },
            attackSpeed: () => stats.get('attackSpeed'),
            damage,
            castBeam: () => ({
              target,
              distance: -position.z,
              point: groupPositions.get(target) ?? position,
            }),
          },
          attack.definition,
        )
      : null;
  const deps: PowerDeps = {
    owner,
    bus,
    tuning: settings,
    damage,
    statuses,
    energy,
    aim,
    targets: () => [{ id: target, position }],
    castWall: (_from, _dir, max) => {
      const wall = options.wallDistanceM;
      return wall !== undefined && wall !== null && wall <= max ? wall : null;
    },
  };
  const synergy = new SynergySystem(
    bus,
    {
      user: owner,
      stats,
      damage,
      statuses,
      addEnergy: (n) => energy.add(n),
      coolWeapon: (amount) => weapon?.vent(amount),
      targets: () => (grouped ? liveTargets().map((t) => t.id) : [target]),
      position: (id) =>
        groupPositions.get(id) ?? (id === target ? position : null),
      userPosition: () => origin,
      applyStatus: (id, app) => statuses.apply(id, app, owner),
    },
    options.synergies ?? [],
  );
  synergy.setTags([...(options.buildTags ?? []), ...implants.tags()]);
  synergy.setImplantTriggers(implants.triggers());
  const powers: Power[] =
    attack.kind === 'powers'
      ? damagingPowerIds(attack.ids, result.warnings).map((id) =>
          createPower(id, deps),
        )
      : [];
  const coreSlots =
    attack.kind === 'powers' && attack.core ? new PowerSlots(powers) : null;
  if (attack.kind === 'powers') coreSlots?.setCore(attack.core);
  let box = hurtboxes.add(target, 0, hurtboxMultiplier);
  // Następca nie dostaje cięcia, które zabiło poprzednika: jedno cięcie = jeden cel.
  let bladeLocked = false;
  const groupBoxes =
    grouped && attack.kind === 'blade'
      ? group.map(({ id }) => ({ ...box, entity: id }))
      : null;
  const blade =
    attack.kind === 'blade'
      ? new PlasmaBlade(
          attack.definition,
          {
            owner,
            team: 'player',
            damage,
            stats,
            energy: energy.pool,
            statuses,
            targets: () =>
              grouped ? liveTargets().map((t) => t.id) : [target],
            positionOf: (id) =>
              groupPositions.get(id) ?? (id === target ? position : null),
            queryArc: () => (bladeLocked ? [] : (groupBoxes ?? [box])),
            attackSpeed: () => stats.get('attackSpeed'),
            aim,
          },
          bus,
          settings,
        )
      : null;
  let held = false;
  let semiRelease = false;
  const maxSteps = Math.floor(
    (options.maxTimeS ?? (enemy.id === 'lind' ? 180 : MAX_TIME_S)) / SIM_DT,
  );
  for (let tick = 1; tick <= maxSteps; tick++) {
    result.elapsedS = tick * SIM_DT;
    synergy.step(SIM_DT);
    damage.step(SIM_DT);
    energy.step(SIM_DT);
    boss?.step(SIM_DT);
    statuses.step(SIM_DT);
    for (let i = delayed.length - 1; i >= 0; i--) {
      const sub = delayed[i]!;
      if (sub.at <= result.elapsedS) {
        damage.deal(target, {
          source: owner,
          amount: sub.damage,
          tags: sub.tags,
          point: position,
        });
        bus.emit('explosion', {
          point: { ...position, x: position.x + sub.distanceM },
          radiusM: sub.radiusM,
          owner,
          tags: sub.tags,
        });
        delayed.splice(i, 1);
      }
    }
    if (!health.dead) {
      if (weapon) {
        // Zwolnienie spustu po strzale, ponawianie wciśnięć do końca cooldownu.
        const before = weapon.shots;
        const draws =
          weapon.definition.fireMode === 'lob' && weapon.definition.draw;
        weapon.step(SIM_DT, {
          ...aim(),
          triggerHeld: draws ? weapon.drawProgress < 1 : !semiRelease,
        });
        if (!draws && !weapon.definition.automatic) {
          if (semiRelease) semiRelease = false;
          else if (
            weapon.shots > before ||
            (weapon.definition.fireMode === 'projectile' &&
              weapon.definition.echo)
          )
            semiRelease = true;
          else {
            // cool(0) zwalnia wejście, nie przesuwa czasu ani ciepła.
            weapon.cool(0);
          }
        }
      }
      if (coreSlots) coreSlots.step(SIM_DT, powerInput);
      else {
        for (const power of powers) {
          if (health.dead) break;
          power.step(SIM_DT, { pressed: true, held: true, released: false });
        }
      }
      if (blade && attack.kind === 'blade') {
        if (bladeLocked && blade.view().phase !== 'active') bladeLocked = false;
        const view = blade.view();
        if (attack.mode === 'combo') {
          blade.step(SIM_DT, bladeInput(true, false, false));
        } else {
          const press = view.state === 'idle' && !held;
          if (press) held = true;
          const release = view.state === 'charging' && view.charge >= 1;
          if (release) held = false;
          blade.step(SIM_DT, bladeInput(press, held, release));
        }
      }
    }
    if (grouped) {
      for (const unit of group) {
        if (!unit.health.dead || recordedKills.has(unit.id)) continue;
        recordedKills.add(unit.id);
        result.kills++;
        result.killTimesS.push(result.elapsedS);
      }
      const next = group.find((unit) => !unit.health.dead);
      if (!next) {
        result.ttkS = result.elapsedS;
        break;
      }
      ({ id: target, health } = next);
    } else if (health.dead) {
      result.kills++;
      result.killTimesS.push(result.elapsedS);
      if (result.kills >= count) {
        result.ttkS = result.elapsedS;
        break;
      }
      removeTarget();
      ({ id: target, health, boss } = createTarget());
      box = hurtboxes.add(target, 0, hurtboxMultiplier);
      bladeLocked = blade !== null;
    }
  }
  result.shots = weapon?.shots ?? 0;
  result.dps = result.elapsedS > 0 ? result.damage / result.elapsedS : 0;
  blade?.dispose();
  synergy.dispose();
  if (boss) removeTarget();
  statuses.dispose();
  energy.dispose();
  return result;
}

function bladeInput(
  pressed: boolean,
  held: boolean,
  released: boolean,
): InputSnapshot {
  const actions = (active: boolean) =>
    new Set<Action>(active ? ['attack'] : []);
  return {
    pressed: actions(pressed),
    held: actions(held),
    released: actions(released),
    lookDelta: { x: 0, y: 0 },
  };
}

export interface AttackRow {
  id: string;
  name: string;
  /** Pojedynczy cel (informacyjnie). */
  results: SimulationResult[];
  /** Paczka PACK_SIZE celów po kolei (miara bramki). */
  packResults: SimulationResult[];
  /** Pojedyncze starcia, w kolejności `BalanceResult.bosses`. */
  bossResults: SimulationResult[];
}
export interface PathRow {
  enemy: string;
  ttkS: [number, number, number];
  choices: [string, string, string];
  medianS: number;
  ratios: [number, number, number];
  passed: boolean;
}
export interface BalanceResult {
  enemies: EnemyDefinition[];
  bosses: EnemyDefinition[];
  attacks: AttackRow[];
  /** Ścieżki wg TTK paczki: to one rozstrzygają bramkę. */
  paths: PathRow[];
  /** Ścieżki wg pojedynczego TTK: informacyjnie, nie wpływają na `passed`. */
  singlePaths: PathRow[];
  bossPaths: PathRow[];
  warnings: string[];
  passed: boolean;
}

export function evaluateGate(ttkS: [number, number, number]) {
  const medianS = [...ttkS].sort((a, b) => a - b)[1]!;
  const ratios = ttkS.map((time) => time / medianS) as [number, number, number];
  return {
    medianS,
    ratios,
    passed:
      Number.isFinite(medianS) &&
      medianS > 0 &&
      ttkS.every(
        (time) =>
          Number.isFinite(time) && time >= medianS / 2 && time <= medianS * 2,
      ),
  };
}

export function runBalance(options: SimulationOptions = {}): BalanceResult {
  const definitions = [...enemyDefinitions.values()];
  const enemies = definitions.filter(
    (definition) => definition.kind !== 'boss' && !definition.bossMinion,
  );
  const bosses = definitions.filter((definition) => definition.kind === 'boss');
  const warnings: string[] = [];
  const candidates: { id: string; name: string; attack: Attack }[] = [
    // Gadżety (slot 4) nie mają ciągłego tempa strzału, a legendy przebijają całą linię — poza tabelą TTK.
    ...[...weaponDefinitions.values()]
      .filter(
        (definition) =>
          definition.category !== 'gadget' && definition.source !== 'legendary',
      )
      .map((definition) => ({
        id: definition.id,
        name: definition.name,
        attack: { kind: 'weapon' as const, definition },
      })),
    ...damagingPowerIds([...powerDefinitions.keys()], warnings).map((id) => ({
      id,
      name: powerDefinitions.get(id)!.name,
      attack: { kind: 'powers' as const, ids: [id] },
    })),
    ...(['combo', 'heavy'] as const).map((mode) => ({
      id: `plasmaBlade:${mode}`,
      name: `Ostrze: ${mode === 'combo' ? 'combo lekkie' : 'ciężki atak'}`,
      attack: {
        kind: 'blade' as const,
        definition: plasmaBladeDefinition,
        mode,
      },
    })),
  ];
  const singleOptions = { ...options, count: 1 };
  const packOptions = { ...options, count: PACK_SIZE };
  const attacks = candidates.map(({ id, name, attack }) => ({
    id,
    name,
    results: enemies.map((enemy) => simulate(attack, enemy, singleOptions)),
    packResults: enemies.map((enemy) => simulate(attack, enemy, packOptions)),
    bossResults: bosses.map((boss) => simulate(attack, boss, singleOptions)),
  }));
  const loadout = (id: string) => {
    const def = loadoutDefinitions.get(id);
    if (!def) throw new Error(`Brak ekwipunku: ${id}`);
    return def;
  };
  const blade = loadout('blade');
  if (blade.blade !== plasmaBladeDefinition.id)
    throw new Error(`Nieznane ostrze: ${blade.blade}`);
  const gunnerPath = loadout('gunner').weapons;
  const resonance = loadout('resonance');
  const rotations = permutations(damagingPowerIds(resonance.powers, warnings));
  const buildPaths = (
    targets: EnemyDefinition[],
    key: 'packResults' | 'results' | 'bossResults',
    sim: SimulationOptions,
  ) =>
    targets.map((enemy, index): PathRow => {
      const best = (rows: { id: string; result: SimulationResult }[]) => {
        const winner = rows.sort((a, b) => a.result.ttkS - b.result.ttkS)[0];
        if (!winner) throw new Error('Brak ofensywnego wyposażenia ścieżki');
        return winner;
      };
      const bestFrom = (ids: readonly string[]) =>
        best(
          ids.map((id) => {
            const row = attacks.find((attack) => attack.id === id);
            const result = row?.[key][index];
            if (!result) throw new Error(`Brak wyniku: ${id}`);
            return { id, result };
          }),
        );
      const b = bestFrom([`${blade.blade}:combo`, `${blade.blade}:heavy`]);
      const g = bestFrom(gunnerPath);
      const p = best(
        rotations.map((ids) => ({
          id: ids.join(' → '),
          result: simulate({ kind: 'powers', ids }, enemy, sim),
        })),
      );
      const ttkS: [number, number, number] = [
        b.result.ttkS,
        p.result.ttkS,
        g.result.ttkS,
      ];
      return {
        enemy: enemy.id,
        ttkS,
        choices: [b.id, p.id, g.id],
        ...evaluateGate(ttkS),
      };
    });
  const paths = buildPaths(enemies, 'packResults', packOptions);
  return {
    enemies,
    bosses,
    attacks,
    paths,
    singlePaths: buildPaths(enemies, 'results', singleOptions),
    bossPaths: buildPaths(bosses, 'bossResults', singleOptions),
    warnings,
    passed: paths.every((path) => path.passed),
  };
}

function permutations(ids: readonly string[]): string[][] {
  if (ids.length === 0) return [[]];
  return ids.flatMap((id, index) =>
    permutations(ids.filter((_, i) => i !== index)).map((tail) => [
      id,
      ...tail,
    ]),
  );
}
