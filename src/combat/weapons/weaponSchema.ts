import { z } from 'zod';
import { isWeaponCategory, slotClassOf } from './weaponSlots';
import type { WeaponSlotClass } from './weaponSlots';

const vec3 = z.tuple([
  z.number().finite(),
  z.number().finite(),
  z.number().finite(),
]);
const poseName = z.string().min(1);

/**
 * Chwyt dłoni dopasowany do modelu broni (tylko widok FPP). `offset` i `rotation`
 * (rad, Euler XYZ) to położenie gniazda dłoni w układzie modelu broni (m, osie glTF):
 * prawa dłoń — `socket_gun` względem korzenia modelu; dłoń podpierająca —
 * `socket_support` względem macierzy węzła `support` (po stałych dwuręcznych).
 * Nazwy póz pochodzą z `src/data/hands/handPoses.json`.
 */
export const weaponGripSchema = z.strictObject({
  offset: vec3,
  rotation: vec3.optional(),
  pose: poseName,
  firePose: poseName,
  support: z
    .strictObject({ offset: vec3, rotation: vec3.optional(), pose: poseName })
    .optional(),
});
export type WeaponGrip = z.infer<typeof weaponGripSchema>;

const ironSightSchema = z
  .strictObject({
    rear: vec3,
    front: vec3,
    eyeReliefM: z.number().positive().optional(),
    rearBaseY: z.number().optional(),
    frontBaseY: z.number().optional(),
  })
  .refine(
    ({ rear, front, rearBaseY, frontBaseY }) =>
      front[2] < rear[2] &&
      (rearBaseY === undefined || rearBaseY < rear[1]) &&
      (frontBaseY === undefined || frontBaseY < front[1]),
    'Muszka musi być przed szczerbinką, a podstawy poniżej linii celowania.',
  );
export type IronSight = z.infer<typeof ironSightSchema>;

const weaponFields = {
  id: z.string().min(1),
  name: z.string().min(1),
  /** Kategoria z `src/data/weaponCategories.json`; wyznacza slot (główna / podręczna) i grupę w warsztacie. */
  category: z.string().refine(isWeaponCategory, 'Nieznana kategoria broni'),
  tags: z.array(z.string().startsWith('#')),
  /** Nazwa modelu FPP: `public/assets/models/<model>.glb`. */
  model: z.string().min(1).optional(),
  /** Pochylenie kamery podglądu w warsztacie (rad); brak = domyślne. Dla broni z płaskimi elementami na boki (kusza). */
  previewPitch: z.number().finite().min(0).max(1.2).optional(),
  /** FOV w celowaniu jako ułamek bazowego (domyślnie `tuning.player.aim.fovScale`). */
  aimFovScale: z.number().finite().min(0.2).max(1).optional(),
  /**
   * Realne powiększenie w celowaniu (≥ 1): FOV = 2·atan(tan(fovBazowy/2) / powiększenie).
   * Gdy ustawione, zastępuje `aimFovScale`; czułość myszy skaluje się z nim automatycznie.
   */
  aimMagnification: z.number().finite().min(1).max(20).optional(),
  /** Chwyt prawej i podpierającej dłoni dla modelu FPP; brak = chwyt domyślny. */
  grip: weaponGripSchema.optional(),
  /** Przyrządy mechaniczne w metrach w układzie modelu FPP. */
  ironSight: ironSightSchema.optional(),
  aimInScale: z.number().finite().positive().default(1).optional(),
  aimSpreadScale: z.number().finite().positive().default(1).optional(),
  aimSensitivityScale: z.number().finite().positive().optional(),
  /** Odrzut broni w widoku FPP jako ułamek bazowego (kompensator, chwyt przedni). */
  recoilScale: z.number().finite().positive().optional(),
  /** Rozrzut bez celowania jako ułamek `spreadDeg` (celownik laserowy); w pełnym celowaniu nie działa. */
  hipSpreadScale: z.number().finite().positive().optional(),
  /** Pojemność cieplna tej broni jako mnożnik statystyki `heatCapacity`. */
  heatCapacityScale: z.number().finite().positive().optional(),
  /** System broni B: tempo chłodzenia tej broni jako mnożnik statystyki `coolingRate`. */
  coolingScale: z.number().finite().positive().optional(),
  /** System broni B: czas blokady po przegrzaniu jako mnożnik `tuning.weapons.overheatLockS`. */
  overheatLockScale: z.number().finite().positive().optional(),
  /**
   * System broni B: mnożnik obrażeń trafienia w głowę dla tej broni (zastępuje mnożnik
   * hurtboxa głowy). Brak = `tuning.weapons.headshotMultiplier`.
   */
  headshotMultiplier: z.number().finite().min(1).max(5).optional(),
  /** System broni B: krótki opis charakteru broni w warsztacie (PL, jedno zdanie). */
  role: z.string().min(1).optional(),
  /**
   * Gadżet (slot 4): broń ma jeden ładunek, który odnawia się po tylu sekundach od strzału
   * (zamiast ciepła i tempa strzałów). HUD pokazuje pierścień odnowienia.
   */
  chargeCooldownS: z.number().finite().positive().optional(),
  /**
   * System broni B: skąd broń pochodzi — sklep warsztatu, nagroda po runie albo legenda
   * z Klasera (komplet 16 fragmentów).
   */
  source: z.enum(['shop', 'drop', 'legendary']).optional(),
  overheatNova: z
    .strictObject({
      radiusM: z.number().positive(),
      damage: z.number().positive(),
      knockback: z.number().nonnegative(),
    })
    .optional(),
  activeCooling: z
    .strictObject({
      windowStartS: z.number().finite().nonnegative().optional(),
      windowDurationS: z.number().finite().positive().optional(),
      bonusS: z.number().finite().positive().optional(),
      penaltyS: z.number().finite().positive().optional(),
    })
    .optional(),
  statuses: z
    .array(
      z.object({
        id: z.string().min(1),
        durationS: z.number().finite().positive(),
        stacks: z.number().int().positive().optional(),
      }),
    )
    .optional(),
};

const projectileFields = {
  ...weaponFields,
  damage: z.number().finite().nonnegative(),
  fireRateHz: z.number().finite().positive(),
  automatic: z.boolean(),
  heatPerShot: z.number().finite().positive(),
  projectileSpeed: z.number().finite().positive(),
  projectileLifetimeS: z.number().finite().positive(),
  spreadDeg: z.number().finite().min(0).max(180),
  onKillSplit: z
    .strictObject({
      count: z.number().int().positive(),
      damageScale: z.number().positive(),
      coneDeg: z.number().positive().max(179),
    })
    .optional(),
  ricochets: z.number().int().nonnegative().optional(),
  /**
   * System broni B: spadek obrażeń z przebytym dystansem pocisku — pełne do `startM`,
   * liniowo do `minScale` przy `endM`, dalej `minScale`.
   */
  damageFalloff: z
    .strictObject({
      startM: z.number().finite().nonnegative(),
      endM: z.number().finite().positive(),
      minScale: z.number().finite().min(0).max(1),
    })
    .refine((f) => f.endM > f.startM, 'endM musi być większe niż startM')
    .optional(),
  /**
   * System broni B: odrzut w symulacji — podbicie kierunku celowania na strzał (stopnie).
   * `horizontalBias` −1..1 przesuwa losowy odrzut poziomy w lewo/prawo; `firstShotScale`
   * mnoży pierwszy strzał serii; `recoverDegPerS` — powrót celownika po puszczeniu spustu;
   * `adsScale` — mnożnik odrzutu w pełnym celowaniu.
   */
  recoil: z
    .strictObject({
      verticalDeg: z.number().finite().nonnegative(),
      horizontalDeg: z.number().finite().nonnegative(),
      horizontalBias: z.number().finite().min(-1).max(1).default(0),
      firstShotScale: z.number().finite().positive().default(1),
      recoverDegPerS: z.number().finite().nonnegative(),
      adsScale: z.number().finite().positive().default(1),
    })
    .optional(),
  /**
   * System broni B: rozrzut rosnący w serii — każdy strzał dodaje `perShotDeg` do półkąta
   * (do `maxDeg`), spadek `recoverDegPerS` po `coolDelay`. W pełnym celowaniu skalowany `adsScale`.
   */
  spreadBloom: z
    .strictObject({
      perShotDeg: z.number().finite().nonnegative(),
      maxDeg: z.number().finite().nonnegative(),
      recoverDegPerS: z.number().finite().positive(),
      adsScale: z.number().finite().min(0).max(1).default(0.25),
    })
    .optional(),
  /** System broni B: mnożnik rozrzutu z biodra w ruchu (bieg/skok mnożą dalej wg tuningu). */
  moveSpreadScale: z.number().finite().min(1).optional(),
  /**
   * Mnożnik rozrzutu z biodra w sprincie (i ślizgu z wciśniętym sprintem); zastępuje
   * `tuning.weapons.sprintSpreadScale`. 1 = broń bez kary za bieg.
   */
  sprintSpreadScale: z.number().finite().min(1).optional(),
  /**
   * System broni B: tryb serii — jedno wciśnięcie spustu (przy `automatic: false`) oddaje
   * `count` strzałów z tempem `rateHz`; `fireRateHz` to wtedy tempo między seriami.
   */
  burst: z
    .strictObject({
      count: z.number().int().min(2),
      rateHz: z.number().finite().positive(),
    })
    .optional(),
  pierceCount: z.number().int().min(1).default(1),
  pierceFalloff: z.number().finite().min(0).max(1).default(0),
  /** Legenda: broń się nie przegrzewa (ciepło nie rośnie, `heatPerShot` jest ignorowane). */
  noOverheat: z.literal(true).optional(),
  /** Legenda: pocisk przechodzi przez cienkie osłony (`BulletBlocker`); ściany nadal go zatrzymują. */
  piercesBlockers: z.literal(true).optional(),
  /**
   * Legenda: zabójstwo strzałem w głowę wysyła natychmiastową wiązkę do głów `count` najbliższych
   * wrogów w zasięgu `rangeM` z widocznością; obrażenia jak strzał w głowę tym pociskiem.
   */
  headKillBeam: z
    .strictObject({
      count: z.number().int().positive(),
      rangeM: z.number().finite().positive(),
    })
    .optional(),
};

const gadgetFields = {
  ...weaponFields,
  automatic: z.literal(false),
  damage: z.number().finite().nonnegative(),
  chargeCooldownS: z.number().finite().positive(),
};

export const weaponSchema = z.discriminatedUnion('fireMode', [
  /**
   * Paralizator (slot 4): błyskawica do `rangeM`, trafiony wróg dostaje `stunned`. Bossowie —
   * krócej (`bossDurationS`) i najwyżej raz na `bossCooldownS`. `chain`: łańcuch do `count`
   * pobliskich wrogów w promieniu `radiusM` od celu głównego; każdy kolejny paraliżowany krócej
   * o `durationFalloff`; łuk nie przechodzi przez ściany.
   */
  z.strictObject({
    ...gadgetFields,
    fireMode: z.literal('stun'),
    rangeM: z.number().finite().positive(),
    stun: z.strictObject({
      durationS: z.number().finite().positive(),
      bossDurationS: z.number().finite().positive(),
      bossCooldownS: z.number().finite().nonnegative(),
    }),
    chain: z.strictObject({
      count: z.number().int().nonnegative(),
      radiusM: z.number().finite().positive(),
      durationFalloff: z.number().finite().min(0).max(1),
    }),
  }),
  /**
   * Impuls EMP (slot 4): stożek o pełnym kącie `coneDeg` i promieniu `radiusM` od wylotu, bez
   * przechodzenia przez ściany. `tagDamage` — obrażenia wobec celów z danym tagiem (najwyższe
   * z pasujących), pozostałe dostają `damage` (0 = brak obrażeń). `jam`: wrogowie z rodzajów
   * `kinds` w stożku dostają `jammed` na `durationS`; `slowS` > 0 — drony poza strefą obrażeń,
   * ale w promieniu `radiusM × slowRadiusScale`, dostają `slowed`.
   */
  z.strictObject({
    ...gadgetFields,
    fireMode: z.literal('emp'),
    radiusM: z.number().finite().positive(),
    coneDeg: z.number().finite().positive().max(360),
    tagDamage: z.record(
      z.string().startsWith('#'),
      z.number().finite().positive(),
    ),
    jam: z.strictObject({
      durationS: z.number().finite().positive(),
      kinds: z.array(z.string().min(1)),
      slowS: z.number().finite().nonnegative(),
      slowRadiusScale: z.number().finite().min(1),
    }),
  }),
  z.strictObject({
    ...weaponFields,
    fireMode: z.literal('arc'),
    automatic: z.literal(true),
    damage: z.number().positive(),
    fireRateHz: z.number().positive(),
    heatPerShot: z.number().positive(),
    rangeM: z.number().positive(),
    chainCount: z.number().int().nonnegative(),
    chainRadiusM: z.number().positive(),
    chainFalloff: z.number().min(0).max(1),
  }),
  z.object({
    ...projectileFields,
    fireMode: z.literal('projectile'),
    tripwire: z
      .strictObject({
        durationS: z.number().finite().positive(),
        minSpanM: z.number().finite().positive(),
        maxSpanM: z.number().finite().positive(),
        damageScale: z.number().finite().positive(),
        radiusM: z.number().finite().positive(),
        offsetM: z.number().finite().positive(),
      })
      .refine((d) => d.minSpanM < d.maxSpanM && d.offsetM > d.radiusM)
      .optional(),
    echo: z
      .object({
        delayFraction: z.number().positive().lt(1),
        damageScale: z.number().finite().positive(),
      })
      .strict()
      .optional(),
  }),
  z
    .object({
      ...weaponFields,
      fireMode: z.literal('beam'),
      automatic: z.literal(true),
      dps: z.number().finite().positive(),
      heatPerS: z.number().finite().positive(),
      rangeM: z.number().finite().positive(),
      tickHz: z.number().finite().positive(),
    })
    .strict(),
  z.object({
    ...projectileFields,
    fireMode: z.literal('lob'),
    draw: z
      .strictObject({
        durationS: z.number().positive(),
        windowS: z.number().positive(),
        perfectScale: z.number().gt(1),
        minDamage: z.number().positive().max(1),
        minSpeed: z.number().positive().max(1),
        minRadius: z.number().positive().max(1),
        visualScale: z.number().positive(),
      })
      .optional(),
    sticky: z.literal(true).optional(),
    cluster: z
      .strictObject({
        count: z.number().int().positive(),
        damage: z.number().positive(),
        radiusM: z.number().positive(),
        scatterM: z.number().nonnegative(),
      })
      .optional(),
    gravity: z.number().finite().positive(),
    radiusM: z.number().finite().positive(),
    explosionDamage: z.number().finite().positive(),
    /**
     * Legenda Grawiton (gadżet): kula nie wybucha przy uderzeniu, tylko zatrzymuje się i przez
     * `pull.durationS` wciąga wrogów w promieniu `pull.radiusM` (odrzut `pull.knockback` ku środkowi
     * `pull.tickHz` razy na sekundę) i zadaje im `pull.crushDps`; na koniec wybucha jak `lob`.
     * Ładunek jest jeden na mapę; `chargeCooldownS` odnawia go tylko w misjach fabularnych.
     */
    singularity: z
      .strictObject({
        pull: z.strictObject({
          radiusM: z.number().finite().positive(),
          durationS: z.number().finite().positive(),
          tickHz: z.number().finite().positive(),
          knockback: z.number().finite().positive(),
          crushDps: z.number().finite().nonnegative(),
        }),
      })
      .optional(),
  }),
  z.object({
    ...projectileFields,
    fireMode: z.literal('spread'),
    pellets: z.number().int().min(2),
    momentum: z
      .object({
        distanceM: z.number().finite().positive(),
        maxSpeed: z.number().finite().positive(),
        damageScale: z.number().finite().min(1),
        spreadScale: z.number().positive().max(1),
      })
      .strict()
      .optional(),
  }),
  z.object({
    ...projectileFields,
    fireMode: z.literal('pierce'),
    pierceCount: z.number().int().min(1),
    pierceFalloff: z.number().finite().min(0).max(1),
  }),
]);
export type WeaponDefinition = z.infer<typeof weaponSchema>;

export function loadWeapon(data: unknown): WeaponDefinition {
  const result = weaponSchema.safeParse(data);
  if (!result.success)
    throw new Error(`Nieprawidłowe dane broni: ${result.error.message}`);
  const def = result.data;
  if (
    def.fireMode === 'lob' &&
    def.draw &&
    (!def.noOverheat ||
      def.ironSight ||
      def.automatic ||
      def.burst ||
      def.singularity ||
      def.sticky)
  )
    throw new Error(
      'Naciąg wymaga pojedynczego impulsu bez ciepła i przyrządów.',
    );
  return def;
}

export function loadWeaponDefinitions(
  data: readonly unknown[],
): ReadonlyMap<string, WeaponDefinition> {
  const definitions = new Map<string, WeaponDefinition>();
  for (const raw of data) {
    const definition = loadWeapon(raw);
    if (definitions.has(definition.id))
      throw new Error(`Powtórzone id broni: ${definition.id}`);
    definitions.set(definition.id, definition);
  }
  return definitions;
}

const modules = import.meta.glob('../../data/weapons/*.json', {
  eager: true,
  import: 'default',
});
export const weaponDefinitions = loadWeaponDefinitions(
  Object.entries(modules).map(([, data]) => data),
);
const loadedBlaster = weaponDefinitions.get('blaster')!;
if (loadedBlaster.fireMode !== 'projectile')
  throw new Error('Nieprawidłowy tryb blastera');
export const blasterDefinition = loadedBlaster;

/** Kategoria broni z danych; `undefined` dla nieznanego id. */
export function weaponCategoryOf(id: string): string | undefined {
  return weaponDefinitions.get(id)?.category;
}

export function weaponSlotClass(id: string): WeaponSlotClass {
  return slotClassOf(id, weaponCategoryOf);
}

export function weaponModelOf(id: string): string | undefined {
  return weaponDefinitions.get(id)?.model;
}

/** Chwyt dla nazwy modelu FPP (pierwsza broń z tym modelem i polem `grip`). */
export function weaponGripOfModel(model: string): WeaponGrip | undefined {
  for (const definition of weaponDefinitions.values())
    if (definition.model === model && definition.grip) return definition.grip;
  return undefined;
}

export function ironSightOfModel(model: string): IronSight | undefined {
  for (const definition of weaponDefinitions.values())
    if (definition.model === model && definition.ironSight)
      return definition.ironSight;
  return undefined;
}
