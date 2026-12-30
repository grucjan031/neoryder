import type { GameContext } from '../core/context';
import type { Vec3 } from '../core/math';
import { Drone } from './drone';
import { Turret } from './turret';
import { Medic } from './medic';
import { Supporter } from './support';
import { Hacker } from './hacker';
import { BeamTurret } from './beamTurret';
import { SwarmNest } from './swarm';
import { Gunner } from './gunner';
import { Assaulter } from './assaulter';
import { Boss } from './boss';
import { enemySchema } from './enemySchema';
import type { EnemyDefinition } from './enemySchema';
import type { Enemy, EnemyDependencies } from './types';

/** Stanowisko stałe: te same dane bez podwozia, z modelem `drive.mountModel`. */
export function mountedDefinition(
  base: EnemyDefinition | undefined,
  mounted: boolean | undefined,
): EnemyDefinition | undefined {
  if (!base?.drive || !mounted) return base;
  const { drive, ...rest } = base;
  return {
    ...rest,
    stationary: true,
    ...(drive.mountModel ? { model: drive.mountModel } : {}),
  };
}

/** Czasy i rozrzut są kopią danych; HP/obrażenia przechodzą przez Stats managera. */
function definitionFor(
  id: string,
  deps: EnemyDependencies,
): EnemyDefinition | undefined {
  const base = mountedDefinition(
    deps.definitions?.get(id) ?? enemyDefinitions.get(id),
    deps.mounted,
  );
  const profile = deps.difficulty;
  if (!base || !profile) return base;
  const definition = structuredClone(base);
  definition.telegraphS *= profile.telegraph;
  definition.cooldownS *= profile.burstBreak;
  if (definition.aimTelegraphS !== undefined)
    definition.aimTelegraphS *= profile.telegraph;
  if (definition.aimLockS !== undefined)
    definition.aimLockS *= profile.telegraph;
  if (definition.spreadDeg !== undefined)
    definition.spreadDeg = Math.min(
      90,
      (definition.spreadDeg * profile.spread) / profile.accuracy,
    );
  if (definition.hack) {
    definition.hack.hackTelegraphS *= profile.telegraph;
    definition.hack.hackCooldownS *= profile.burstBreak;
  }
  // B-Z11: mechaniki specjalne Szturmowca skalują się z trudnością tak jak zwykły cios.
  if (definition.explode) definition.explode.fuseS *= profile.telegraph;
  for (const move of [definition.leap, definition.charge]) {
    if (!move) continue;
    move.windupS *= profile.telegraph;
    move.cooldownS *= profile.burstBreak;
  }
  // B-Z14: zapalniki i znaczniki ładunków skalują się jak zapowiedzi, przerwy jak przerwa między seriami.
  if (definition.grenade) definition.grenade.fuseS *= profile.telegraph;
  if (definition.mortar) definition.mortar.markS *= profile.telegraph;
  if (definition.mines) {
    definition.mines.armS *= profile.telegraph;
    definition.mines.intervalS *= profile.burstBreak;
  }
  // B-Z15: zapowiedzi i odnowienia wsparcia skalują się z trudnością jak zwykłe ataki.
  if (definition.shieldAlly?.variant === 'bubble')
    definition.shieldAlly.cooldownS *= profile.burstBreak;
  if (definition.summonAllies) {
    definition.summonAllies.telegraphS *= profile.telegraph;
    definition.summonAllies.intervalS *= profile.burstBreak;
  }
  if (definition.deployTurret) {
    definition.deployTurret.deployS *= profile.telegraph;
    definition.deployTurret.cooldownS *= profile.burstBreak;
  }
  // B-Z18: skok Pająka i salwa Mecha skalują się z trudnością jak zwykłe zapowiedzi i przerwy.
  if (definition.hop) {
    definition.hop.windupS *= profile.telegraph;
    definition.hop.intervalS *= profile.burstBreak;
  }
  if (definition.salvo) {
    definition.salvo.telegraphS *= profile.telegraph;
    definition.salvo.everyS *= profile.burstBreak;
  }
  // B-Z19: zapowiedzi haka, fali i włazu skalują się jak zwykłe zapowiedzi, odnowienia jak przerwa między seriami.
  for (const move of [definition.pull, definition.shockwave]) {
    if (!move) continue;
    move.windupS *= profile.telegraph;
    move.cooldownS *= profile.burstBreak;
  }
  if (definition.burrow) definition.burrow.warnS *= profile.telegraph;
  if (definition.dodge) definition.dodge.cooldownS *= profile.burstBreak;
  for (const phase of definition.boss?.phases ?? [])
    for (const pattern of phase.patterns) {
      pattern.telegraphS *= profile.telegraph;
      pattern.cooldownS *= profile.burstBreak;
    }
  return definition;
}

export type EnemyFactory = (
  ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>,
  deps: EnemyDependencies,
  id: string,
  position: Vec3,
) => Enemy;
export const enemyDefinitions = new Map<string, EnemyDefinition>();
export const enemyRegistry = new Map<string, EnemyFactory>();
const factories = new Map<string, EnemyFactory>([
  [
    'boss',
    (ctx, deps, id, position) => {
      const definition = definitionFor(id, deps);
      if (!definition) throw new Error(`Nieznany wróg: ${id}`);
      return new Boss(ctx, deps, definition, position);
    },
  ],
  [
    'gunner',
    (ctx, deps, id, position) => {
      const definition = definitionFor(id, deps);
      if (!definition) throw new Error(`Nieznany wróg: ${id}`);
      return new Gunner(ctx, deps, definition, position);
    },
  ],
  [
    // F2-13: Snajper to Strzelec z innymi danymi (długi telegraf, blokada celu, laser).
    'sniper',
    (ctx, deps, id, position) => {
      const definition = definitionFor(id, deps);
      if (!definition) throw new Error(`Nieznany wróg: ${id}`);
      return new Gunner(ctx, deps, definition, position);
    },
  ],
  [
    'drone',
    (ctx, deps, id, position) => {
      const definition = definitionFor(id, deps);
      if (!definition) throw new Error(`Nieznany wróg: ${id}`);
      return new Drone(ctx, deps, definition, position);
    },
  ],
  [
    'assaulter',
    (ctx, deps, id, position) => {
      const definition = definitionFor(id, deps);
      if (!definition) throw new Error(`Nieznany wróg: ${id}`);
      return new Assaulter(ctx, deps, definition, position);
    },
  ],
]);
for (const [kind, EnemyClass] of [
  ['medic', Medic],
  ['support', Supporter],
  ['turret', Turret],
  ['beamTurret', BeamTurret],
  ['swarmNest', SwarmNest],
  ['hacker', Hacker],
] as const)
  factories.set(kind, (ctx, deps, id, position) => {
    const definition = definitionFor(id, deps);
    if (!definition) throw new Error(`Nieznany wróg: ${id}`);
    return new EnemyClass(ctx, deps, definition, position);
  });
for (const kind of ['shielder', 'executor', 'chimera'])
  factories.set(kind, (ctx, deps, id, position) => {
    const definition = definitionFor(id, deps);
    if (!definition) throw new Error(`Nieznany wróg: ${id}`);
    return new Assaulter(ctx, deps, definition, position);
  });
const files = import.meta.glob<unknown>('../data/enemies/*.json', {
  eager: true,
  import: 'default',
});
for (const raw of Object.values(files)) {
  const definition = enemySchema.parse(raw);
  const factory = factories.get(definition.kind);
  if (!factory) throw new Error(`Nieznany archetyp: ${definition.kind}`);
  if (enemyRegistry.has(definition.id))
    throw new Error(`Powtórzony wróg: ${definition.id}`);
  enemyDefinitions.set(definition.id, definition);
  enemyRegistry.set(definition.id, factory);
}
/** Krótkie nazwy komend debug: `spawn swarm` tworzy gniazdo roju. */
const aliases: Readonly<Record<string, string>> = { swarm: 'swarmNest' };
export function enemyAlias(id: string): string {
  return Object.hasOwn(aliases, id) ? aliases[id]! : id;
}
export function availableEnemyIds(): string[] {
  return [...enemyRegistry.keys()];
}
export function createEnemy(
  ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>,
  deps: EnemyDependencies,
  id: string,
  position: Vec3,
): Enemy {
  const factory = enemyRegistry.get(id);
  if (!factory) throw new Error(`Nieznany wróg: ${id}`);
  const enemy = factory(ctx, deps, id, position);
  if (enemy.definition.damageTakenScale)
    deps.damage.setDamageTakenScale(
      enemy.id,
      enemy.definition.damageTakenScale,
    );
  return enemy;
}
