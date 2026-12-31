import familiesData from '../data/bestiary/families.pl.json';
import defeatText from '../data/ui/defeat.pl.json';
import rangeText from '../data/ui/range.pl.json';
import type { EnemyDefinition } from '../enemies/enemySchema';
import { enemyDefinitions } from '../enemies/registry';
import { bestiaryContent } from './bestiary';
import type { BestiaryRank } from './bestiary';
import { bestiaryFamiliesSchema } from './bestiarySchema';
import type { BestiaryEntry } from './bestiarySchema';

export const bestiaryLabels = bestiaryFamiliesSchema.parse(familiesData);
export const bestiaryEntries: readonly BestiaryEntry[] =
  bestiaryContent.entries;

export function enemyDefinition(id: string): EnemyDefinition {
  const definition = enemyDefinitions.get(id);
  if (!definition) throw new Error(`Nieznany wróg: ${id}`);
  return definition;
}

export function bestiaryRank(id: string): BestiaryRank {
  const definition = enemyDefinition(id);
  if (definition.kind === 'boss') return 'boss';
  return definition.elite ? 'elite' : 'normal';
}

/** Nazwa z istniejącego źródła; własne `name` ma tylko wróg, który go nie ma. */
export function sourcedName(entry: BestiaryEntry): string | undefined {
  const causes: Record<string, { label: string } | undefined> =
    defeatText.causes;
  const range: Record<string, string | undefined> = rangeText.enemies;
  const key = entry.nameKey ?? entry.id;
  return (
    enemyDefinition(entry.id).boss?.name ?? causes[key]?.label ?? range[key]
  );
}

export function bestiaryName(entry: BestiaryEntry): string {
  return sourcedName(entry) ?? entry.name ?? entry.id;
}

export interface BestiaryNumbers {
  health: number;
  /** Najmocniejszy pojedynczy cios, pocisk albo wybuch; 0, gdy wróg nie zadaje obrażeń. */
  damage: number;
  speed: number;
}

/** Ciało, którym wróg walczy: dla gniazda roju to pojedyncza kula. */
export function fighterDefinition(id: string): EnemyDefinition {
  const definition = enemyDefinition(id);
  return definition.swarm
    ? enemyDefinition(definition.swarm.memberId)
    : definition;
}

export function bestiaryNumbers(id: string): BestiaryNumbers {
  const d = fighterDefinition(id);
  const attacks = d.boss
    ? d.boss.phases.flatMap((phase) =>
        phase.patterns.map((pattern) => pattern.damage),
      )
    : d.projectileDamage
      ? [d.projectileDamage, d.salvo?.damage]
      : [
          d.damage,
          d.explode?.damage,
          d.leap?.damage,
          d.charge?.damage,
          d.throw?.damage,
          d.shockwave?.damage,
        ];
  return {
    health: d.maxHealth,
    damage: Math.max(0, ...attacks.map((value) => value ?? 0)),
    speed: d.moveSpeed,
  };
}

export type BestiaryTraitKey =
  | 'head'
  | 'body'
  | 'melee'
  | 'ranged'
  | 'back'
  | 'radiators'
  | 'shield'
  | 'deflect'
  | 'knockback'
  | 'noGrab'
  | 'grab'
  | 'emp';

export interface BestiaryTrait {
  kind: 'weak' | 'resist';
  key: BestiaryTraitKey;
  /** Mnożnik obrażeń, gdy cecha go ma. */
  value?: number;
}

/** Od tej odporności na odrzut wróg ledwie się cofa. */
const HEAVY_KNOCKBACK_RESIST = 0.5;

/** Odporności i słabości wyłącznie z danych wroga. */
export function bestiaryTraits(id: string): BestiaryTrait[] {
  const d = fighterDefinition(id);
  const traits: BestiaryTrait[] = [];
  const scaled = (key: BestiaryTraitKey, value: number | undefined) => {
    if (value !== undefined && value !== 1)
      traits.push({ kind: value > 1 ? 'weak' : 'resist', key, value });
  };
  scaled('head', d.body?.headMultiplier);
  scaled('body', d.body?.torsoMultiplier);
  scaled('melee', d.damageTakenScale?.melee);
  scaled('ranged', d.damageTakenScale?.ranged);
  scaled('back', d.weakPoint?.multiplier);
  scaled('radiators', d.radiators?.multiplier);
  if (d.swarmMember || d.shieldAlly?.variant === 'screen')
    traits.push({ kind: 'weak', key: 'emp' });
  if (d.grabbable) traits.push({ kind: 'weak', key: 'grab' });
  if (d.shield) traits.push({ kind: 'resist', key: 'shield' });
  if (d.boss?.deflect) traits.push({ kind: 'resist', key: 'deflect' });
  if (d.knockbackResist >= HEAVY_KNOCKBACK_RESIST)
    traits.push({ kind: 'resist', key: 'knockback' });
  if (!d.grabbable) traits.push({ kind: 'resist', key: 'noGrab' });
  return traits;
}
