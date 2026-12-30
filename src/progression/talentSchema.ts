import { z } from 'zod';
import { TREE_IDS, type TreeId } from '../core/metaTypes';
import { STAT_IDS } from '../core/stats';

/** Perki zmieniające zasady ekwipunku w warsztacie (nie działają w symulacji runu). */
export const TALENT_PERKS = ['dualPrimary', 'thirdPower'] as const;
export type TalentPerk = (typeof TALENT_PERKS)[number];

/** Liczba ścieżek i perków bojowych, bez Laboratorium. */
export const PATHS_PER_TREE = 3;
export const PERKS_PER_PATH = 5;

/**
 * Komplet perków i nazwy ich liczb. Wartości są wyłącznie w `src/data/talents/*.json`;
 * opis perka wstawia je przez `{nazwa}` albo `{nazwa%}`.
 */
export const PERK_PARAMS = {
  resCapacitor: ['energy'],
  resFlow: ['refund'],
  resThirdPower: [],
  resBloodCast: ['healthPerEnergy', 'minHealth'],
  resOverflow: ['strength', 'delayS'],
  resConduct: ['damage'],
  resSplit: ['damage', 'rangeM', 'cooldownS'],
  resBrittle: ['durationS', 'bonus'],
  resSoulBurst: ['damage', 'radiusM'],
  resCataclysm: ['casts', 'strength'],
  resMindShield: ['reduction', 'durationS'],
  resPhaseReturn: ['energy'],
  resLifeEcho: ['share', 'maxPerS'],
  resWarp: ['healthFraction', 'worldScale', 'durationS', 'cooldownS'],
  resAvatar: ['energy', 'durationS'],
  gunColdBlood: ['heatShare', 'health'],
  gunWeakSpot: ['damage'],
  gunPierce: ['targets', 'falloff'],
  gunDeadeye: ['chargeS', 'damage'],
  gunDeathMark: ['targets', 'rangeM', 'durationS', 'bonus'],
  gunRapidLock: ['attackSpeed'],
  gunDualPrimary: [],
  gunRunCool: ['heatShare', 'guard', 'guardS'],
  gunHotBarrel: ['damage'],
  gunOverdrive: ['durationS', 'endHeat', 'cooldownS'],
  gunShrapnel: ['radius', 'damage'],
  gunThermal: ['durationS'],
  gunArcRelay: ['damage', 'rangeM', 'cooldownS'],
  gunChainReaction: ['damage', 'radiusM', 'burnS', 'delayS'],
  gunSparkArsenal: ['kills', 'damage', 'radiusM'],
  spareDie: ['dice'],
  spareDieMaster: ['dice'],
  melPerfectParry: ['window', 'energy'],
  melRiposte: ['damage', 'durationS'],
  melReturnFire: ['damage', 'turnRadS'],
  melRhythm: ['attackSpeed', 'stacks', 'durationS'],
  melBladeWave: ['damage', 'rangeM', 'speed', 'widthM'],
  melLightStep: ['jumps'],
  melBloodPulse: ['health'],
  melThroatLeap: ['damage', 'radiusM'],
  melExecutioner: ['threshold', 'invulnS'],
  melFrenzy: [
    'kills',
    'windowS',
    'durationS',
    'damage',
    'attackSpeed',
    'moveSpeed',
  ],
  melHardGuard: ['reduction', 'energy'],
  melTitanArm: ['durationS', 'bonus'],
  melBoomerang: ['damage'],
  melQuake: ['damage', 'radiusM', 'speed', 'knockback', 'heightM'],
  melUndying: ['radiusM', 'damage', 'knockback', 'invulnS', 'arenaWaves'],
} as const satisfies Record<string, readonly string[]>;
export type PerkId = keyof typeof PERK_PARAMS;
export type PerkParams<K extends PerkId> = Readonly<
  Record<(typeof PERK_PARAMS)[K][number], number>
>;

const perkIds = Object.keys(PERK_PARAMS) as [PerkId, ...PerkId[]];

const talentEffectsSchema = z.strictObject({
  /** Stały `StatModifier` ze źródłem `talent:<id>`; wartość to parametr perka. */
  modifiers: z
    .array(
      z.strictObject({
        stat: z.enum(STAT_IDS),
        type: z.enum(['flat', 'percent', 'mult']),
        param: z.string().min(1),
      }),
    )
    .optional(),
  /** Tagi buildu dla synergii (`#build_*`). */
  tags: z.array(z.string().startsWith('#')).optional(),
  /** Zasady ekwipunku: druga broń główna, trzeci slot spella. */
  perks: z.array(z.enum(TALENT_PERKS)).optional(),
});
export type TalentEffects = z.infer<typeof talentEffectsSchema>;

const text = z.string().min(1);

export const talentNodeSchema = z
  .strictObject({
    id: z.enum(perkIds),
    name: text,
    /** Jedno zdanie z `{param}` lub `{param%}` w miejscu liczb. */
    description: text,
    /** Koszt w punktach talentów. */
    cost: z.number().int().min(1).max(3),
    params: z.record(z.string(), z.number().finite()).default({}),
    effects: talentEffectsSchema.default({}),
  })
  .superRefine((node, ctx) => {
    const expected: readonly string[] = PERK_PARAMS[node.id];
    const given = Object.keys(node.params);
    const wrong = [
      ...expected.filter((key) => !given.includes(key)),
      ...given.filter((key) => !expected.includes(key)),
    ];
    if (wrong.length > 0)
      ctx.addIssue({
        code: 'custom',
        path: ['params'],
        message: `Niezgodne parametry perka ${node.id}: ${wrong.join(', ')}`,
      });
    for (const { param } of node.effects.modifiers ?? [])
      if (!expected.includes(param))
        ctx.addIssue({
          code: 'custom',
          path: ['effects', 'modifiers'],
          message: `Nieznany parametr modyfikatora: ${param}`,
        });
    for (const [, param] of node.description.matchAll(/\{(\w+)%?\}/g))
      if (!expected.includes(param!))
        ctx.addIssue({
          code: 'custom',
          path: ['description'],
          message: `Nieznany parametr w opisie: ${param}`,
        });
  });
export type TalentNode = z.infer<typeof talentNodeSchema>;

export const talentPathSchema = z
  .strictObject({
    id: text,
    name: text,
    summary: text,
    perks: z.array(talentNodeSchema),
  })
  .refine((path) =>
    path.id === 'implantLab'
      ? path.perks.length === 2 &&
        path.perks[0]?.id === 'spareDie' &&
        path.perks[1]?.id === 'spareDieMaster' &&
        path.perks.every(
          (perk) =>
            Number.isSafeInteger(perk.params.dice) && perk.params.dice! > 0,
        )
      : path.perks.length === PERKS_PER_PATH,
  );
export type TalentPath = z.infer<typeof talentPathSchema>;

export const talentTreeSchema = z
  .strictObject({
    tree: z.enum(TREE_IDS),
    name: text,
    summary: text,
    paths: z.array(talentPathSchema),
  })
  .refine(
    (tree) =>
      tree.paths.filter((path) => path.id !== 'implantLab').length ===
        PATHS_PER_TREE &&
      tree.paths.filter((path) => path.id === 'implantLab').length ===
        (tree.tree === 'gunner' ? 1 : 0),
  );
export type TalentTree = z.infer<typeof talentTreeSchema>;

/** Perk razem z miejscem: `previous` trzeba kupić wcześniej. */
export interface TalentPlace {
  tree: TalentTree;
  path: TalentPath;
  index: number;
  node: TalentNode;
  previous: TalentNode | null;
}

/** Ładuje drzewka w kolejności `TREE_IDS`; id perków i ścieżek są unikalne w całym komplecie. */
export function loadTalentTrees(
  data: readonly unknown[],
): ReadonlyMap<TreeId, TalentTree> {
  const loaded = data.map((raw) => talentTreeSchema.parse(raw));
  const seen = new Set<string>();
  const unique = (kind: string, id: string) => {
    if (seen.has(`${kind}:${id}`)) throw new Error(`Powtórzone id: ${id}`);
    seen.add(`${kind}:${id}`);
  };
  for (const tree of loaded) {
    unique('tree', tree.tree);
    for (const path of tree.paths) {
      unique('path', path.id);
      for (const perk of path.perks) unique('perk', perk.id);
    }
  }
  loaded.sort((a, b) => TREE_IDS.indexOf(a.tree) - TREE_IDS.indexOf(b.tree));
  return new Map(loaded.map((tree) => [tree.tree, tree]));
}

export function indexTalents(
  trees: ReadonlyMap<TreeId, TalentTree>,
): ReadonlyMap<string, TalentPlace> {
  const places = new Map<string, TalentPlace>();
  for (const tree of trees.values())
    for (const path of tree.paths)
      path.perks.forEach((node, index) =>
        places.set(node.id, {
          tree,
          path,
          index,
          node,
          previous: path.perks[index - 1] ?? null,
        }),
      );
  return places;
}

const modules = import.meta.glob('../data/talents/*.json', {
  eager: true,
  import: 'default',
});
export const talentTrees = loadTalentTrees(Object.values(modules));
/** Wszystkie perki po id, w kolejności zakładek, ścieżek i kupowania. */
export const talentIndex = indexTalents(talentTrees);

/** Liczby perka z danych. */
export function perkParams<K extends PerkId>(id: K): PerkParams<K> {
  return talentIndex.get(id)!.node.params as PerkParams<K>;
}
